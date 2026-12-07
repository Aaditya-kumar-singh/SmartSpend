-- Reconciliation decisions retain all evidence; no automatic merges.
CREATE TABLE overlap_decisions (
 workspace_id TEXT NOT NULL, id TEXT NOT NULL, document_id TEXT NOT NULL, version INTEGER NOT NULL, raw_id TEXT NOT NULL,
 transaction_id TEXT NOT NULL, transaction_revision INTEGER NOT NULL, decision TEXT NOT NULL CHECK(decision IN ('duplicate','distinct')),
 reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 3 AND 300), state TEXT NOT NULL DEFAULT 'confirmed' CHECK(state IN ('confirmed','reversed')),
 undo_reason TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(workspace_id,id), FOREIGN KEY(workspace_id,document_id,version,raw_id) REFERENCES normalized_rows(workspace_id,document_id,version,raw_id),
 FOREIGN KEY(workspace_id,transaction_id) REFERENCES transactions(workspace_id,id)
) STRICT;
CREATE UNIQUE INDEX overlap_active_pair ON overlap_decisions(workspace_id,raw_id,transaction_id) WHERE state='confirmed';
CREATE UNIQUE INDEX overlap_active_duplicate ON overlap_decisions(workspace_id,raw_id) WHERE state='confirmed' AND decision='duplicate';
CREATE TRIGGER overlap_guard BEFORE INSERT ON overlap_decisions BEGIN
 SELECT CASE WHEN NEW.state<>'confirmed' OR NOT EXISTS(
 SELECT 1 FROM normalized_rows n JOIN document_mappings m ON m.workspace_id=n.workspace_id AND m.document_id=n.document_id AND m.version=n.version JOIN documents d ON d.workspace_id=n.workspace_id AND d.id=n.document_id JOIN transactions t ON t.workspace_id=n.workspace_id AND t.id=NEW.transaction_id
 JOIN accounts a ON a.workspace_id=m.workspace_id AND a.id=m.account_id
 WHERE n.workspace_id=NEW.workspace_id AND n.document_id=NEW.document_id AND n.version=NEW.version AND n.raw_id=NEW.raw_id AND n.disposition='candidate' AND m.state='ready' AND m.balance_status IN ('passed','unavailable') AND m.version=(SELECT max(version) FROM document_mappings WHERE workspace_id=n.workspace_id AND document_id=n.document_id) AND d.status IN ('preview_ready','partially_committed','committed') AND t.revision=NEW.transaction_revision AND t.account_id=m.account_id AND t.currency=a.currency AND t.amount_minor=n.amount_minor AND t.transaction_date BETWEEN date(n.transaction_date,'-3 days') AND date(n.transaction_date,'+3 days') AND t.review_status='approved' AND t.superseded_by IS NULL
 AND EXISTS(SELECT 1 FROM transaction_sources s JOIN raw_transactions r ON r.workspace_id=s.workspace_id AND r.id=s.raw_id WHERE s.workspace_id=t.workspace_id AND s.transaction_id=t.id AND r.document_id<>NEW.document_id)
 AND NOT EXISTS(SELECT 1 FROM transaction_sources WHERE workspace_id=n.workspace_id AND raw_id=n.raw_id)
 AND (NEW.decision='distinct' OR ((n.reference_number IS NULL OR t.reference_number IS NULL OR n.reference_number=t.reference_number) AND NOT EXISTS(SELECT 1 FROM transaction_sources s JOIN raw_transactions r ON r.workspace_id=s.workspace_id AND r.id=s.raw_id WHERE s.workspace_id=t.workspace_id AND s.transaction_id=t.id AND r.document_id=NEW.document_id)))
 ) THEN RAISE(ABORT,'invalid overlap decision') END;
END;
CREATE TRIGGER overlap_apply AFTER INSERT ON overlap_decisions BEGIN
 INSERT INTO transaction_sources(workspace_id,raw_id,transaction_id,link_reason) SELECT NEW.workspace_id,NEW.raw_id,NEW.transaction_id,'reconciled duplicate' WHERE NEW.decision='duplicate';
 INSERT INTO audit_events(workspace_id,id,actor,entity_type,entity_id,action,reason,after_json) VALUES(NEW.workspace_id,NEW.id,'local-user','overlap',NEW.id,NEW.decision,NEW.reason,json_object('raw_id',NEW.raw_id,'transaction_id',NEW.transaction_id));
 UPDATE workspace_usage SET ledger_version=ledger_version+1 WHERE workspace_id=NEW.workspace_id;
 UPDATE documents SET status=CASE WHEN NOT EXISTS(SELECT 1 FROM normalized_rows n WHERE n.workspace_id=NEW.workspace_id AND n.document_id=NEW.document_id AND n.version=NEW.version AND (n.disposition='invalid' OR (n.disposition='candidate' AND NOT EXISTS(SELECT 1 FROM transaction_sources s WHERE s.workspace_id=n.workspace_id AND s.raw_id=n.raw_id)))) THEN 'committed' ELSE 'partially_committed' END,revision=revision+1 WHERE workspace_id=NEW.workspace_id AND id=NEW.document_id AND NEW.decision='duplicate';
END;
CREATE TRIGGER overlap_undo_guard BEFORE UPDATE OF state ON overlap_decisions BEGIN
 SELECT CASE WHEN OLD.state<>'confirmed' OR NEW.state<>'reversed' OR length(trim(coalesce(NEW.undo_reason,'')))<3 OR (OLD.decision='distinct' AND EXISTS(SELECT 1 FROM transaction_sources WHERE workspace_id=OLD.workspace_id AND raw_id=OLD.raw_id)) THEN RAISE(ABORT,'cannot undo overlap') END;
END;
CREATE TRIGGER overlap_undo AFTER UPDATE OF state ON overlap_decisions WHEN NEW.state='reversed' BEGIN
 DELETE FROM transaction_sources WHERE workspace_id=OLD.workspace_id AND raw_id=OLD.raw_id AND transaction_id=OLD.transaction_id AND link_reason='reconciled duplicate' AND OLD.decision='duplicate';
 INSERT INTO audit_events(workspace_id,id,actor,entity_type,entity_id,action,reason) VALUES(OLD.workspace_id,OLD.id||':undo','local-user','overlap',OLD.id,'undo',NEW.undo_reason);
 UPDATE workspace_usage SET ledger_version=ledger_version+1 WHERE workspace_id=OLD.workspace_id;
 UPDATE documents SET status=CASE WHEN EXISTS(SELECT 1 FROM transaction_sources s JOIN raw_transactions r ON r.workspace_id=s.workspace_id AND r.id=s.raw_id WHERE r.workspace_id=OLD.workspace_id AND r.document_id=OLD.document_id) THEN 'partially_committed' ELSE 'preview_ready' END,revision=revision+1 WHERE workspace_id=OLD.workspace_id AND id=OLD.document_id AND OLD.decision='duplicate';
END;
-- Retain the stage 3 approval checks but accept only explicit per-candidate distinct decisions.
DROP TRIGGER approval_guard;
CREATE TRIGGER approval_guard BEFORE INSERT ON ledger_approvals BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM normalized_rows n JOIN document_mappings m ON m.workspace_id=n.workspace_id AND m.document_id=n.document_id AND m.version=n.version JOIN documents d ON d.workspace_id=m.workspace_id AND d.id=m.document_id WHERE n.workspace_id=NEW.workspace_id AND n.document_id=NEW.document_id AND n.version=NEW.version AND n.raw_id=NEW.raw_id AND n.disposition='candidate' AND m.state='ready' AND m.balance_status IN ('passed','unavailable') AND d.status IN ('preview_ready','partially_committed','committed') AND m.version=(SELECT max(version) FROM document_mappings WHERE workspace_id=m.workspace_id AND document_id=m.document_id)) THEN RAISE(ABORT,'approval blocked') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM transaction_sources WHERE workspace_id=NEW.workspace_id AND raw_id=NEW.raw_id) THEN RAISE(ABORT,'source already linked') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM normalized_rows n JOIN document_mappings m ON m.workspace_id=n.workspace_id AND m.document_id=n.document_id AND m.version=n.version JOIN accounts a ON a.workspace_id=m.workspace_id AND a.id=m.account_id JOIN transactions t ON t.workspace_id=m.workspace_id AND t.account_id=m.account_id AND t.currency=a.currency AND t.amount_minor=n.amount_minor AND t.transaction_date BETWEEN date(n.transaction_date,'-3 days') AND date(n.transaction_date,'+3 days') JOIN transaction_sources s ON s.workspace_id=t.workspace_id AND s.transaction_id=t.id JOIN raw_transactions r ON r.workspace_id=s.workspace_id AND r.id=s.raw_id WHERE n.workspace_id=NEW.workspace_id AND n.document_id=NEW.document_id AND n.version=NEW.version AND n.raw_id=NEW.raw_id AND r.document_id<>NEW.document_id AND t.superseded_by IS NULL AND NOT EXISTS(SELECT 1 FROM overlap_decisions o WHERE o.workspace_id=n.workspace_id AND o.raw_id=n.raw_id AND o.version=n.version AND o.transaction_id=t.id AND o.transaction_revision=t.revision AND o.decision='distinct' AND o.state='confirmed')) THEN RAISE(ABORT,'possible overlapping transaction') END;
END;
DROP TRIGGER approval_apply;
CREATE TRIGGER approval_apply AFTER INSERT ON ledger_approvals BEGIN
 INSERT INTO transactions(workspace_id,id,account_id,transaction_date,description,amount_minor,currency,type,payment_method,reference_number,review_status)
 SELECT n.workspace_id,NEW.transaction_id,m.account_id,n.transaction_date,n.description,n.amount_minor,a.currency,NEW.type,'unknown',n.reference_number,'approved'
 FROM normalized_rows n JOIN document_mappings m ON m.workspace_id=n.workspace_id AND m.document_id=n.document_id AND m.version=n.version JOIN accounts a ON a.workspace_id=m.workspace_id AND a.id=m.account_id WHERE n.workspace_id=NEW.workspace_id AND n.document_id=NEW.document_id AND n.version=NEW.version AND n.raw_id=NEW.raw_id;
 INSERT INTO transaction_sources(workspace_id,raw_id,transaction_id,link_reason) VALUES(NEW.workspace_id,NEW.raw_id,NEW.transaction_id,'approved');
 INSERT INTO audit_events(workspace_id,id,actor,entity_type,entity_id,action,reason,after_json) VALUES(NEW.workspace_id,NEW.transaction_id,'local-user','transaction',NEW.transaction_id,'approve',NEW.reason,json_object('raw_id',NEW.raw_id,'version',NEW.version,'type',NEW.type));
 UPDATE documents SET status=CASE WHEN NOT EXISTS(SELECT 1 FROM normalized_rows n WHERE n.workspace_id=NEW.workspace_id AND n.document_id=NEW.document_id AND n.version=NEW.version AND (n.disposition='invalid' OR (n.disposition='candidate' AND NOT EXISTS(SELECT 1 FROM transaction_sources s WHERE s.workspace_id=n.workspace_id AND s.raw_id=n.raw_id)))) THEN 'committed' ELSE 'partially_committed' END,revision=revision+1 WHERE workspace_id=NEW.workspace_id AND id=NEW.document_id;
END;
-- Pair links do not change economic types or amounts. The reviewed types remain authoritative.
CREATE TABLE reconciliation_links (
 workspace_id TEXT NOT NULL,id TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('internal_transfer','card_payment','purchase_refund','gateway_settlement')),
 left_id TEXT NOT NULL,right_id TEXT NOT NULL,left_revision INTEGER NOT NULL,right_revision INTEGER NOT NULL,
 allocated_minor INTEGER NOT NULL CHECK(allocated_minor BETWEEN 1 AND 100000000000),reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 3 AND 300),
 state TEXT NOT NULL DEFAULT 'confirmed' CHECK(state IN ('confirmed','reversed')),undo_reason TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(workspace_id,id),FOREIGN KEY(workspace_id,left_id) REFERENCES transactions(workspace_id,id),FOREIGN KEY(workspace_id,right_id) REFERENCES transactions(workspace_id,id),
 CHECK(left_id<>right_id)
) STRICT;
CREATE INDEX reconciliation_left ON reconciliation_links(workspace_id,left_id,state);
CREATE INDEX reconciliation_right ON reconciliation_links(workspace_id,right_id,state);
CREATE UNIQUE INDEX reconciliation_active_pair ON reconciliation_links(workspace_id,left_id,right_id) WHERE state='confirmed';
CREATE TRIGGER reconciliation_guard BEFORE INSERT ON reconciliation_links BEGIN
 SELECT CASE WHEN NEW.state<>'confirmed' OR NOT EXISTS(SELECT 1 FROM transactions l JOIN transactions r ON r.workspace_id=l.workspace_id AND r.id=NEW.right_id JOIN accounts a ON a.workspace_id=l.workspace_id AND a.id=l.account_id JOIN accounts b ON b.workspace_id=r.workspace_id AND b.id=r.account_id WHERE l.workspace_id=NEW.workspace_id AND l.id=NEW.left_id AND l.revision=NEW.left_revision AND r.revision=NEW.right_revision AND l.review_status='approved' AND r.review_status='approved' AND l.superseded_by IS NULL AND r.superseded_by IS NULL AND l.currency=r.currency AND l.amount_minor<0 AND r.amount_minor>0 AND (
 (NEW.kind='purchase_refund' AND l.type='purchase' AND r.type='purchase_refund' AND l.account_id=r.account_id AND r.transaction_date BETWEEN l.transaction_date AND date(l.transaction_date,'+90 days') AND NEW.allocated_minor<=-l.amount_minor AND NEW.allocated_minor<=r.amount_minor)
 OR (NEW.kind IN ('internal_transfer','card_payment','gateway_settlement') AND l.type=NEW.kind AND r.type=NEW.kind AND l.account_id<>r.account_id AND a.owner_confirmed=1 AND b.owner_confirmed=1 AND -l.amount_minor=r.amount_minor AND NEW.allocated_minor=r.amount_minor AND r.transaction_date BETWEEN date(l.transaction_date,'-5 days') AND date(l.transaction_date,'+5 days') AND (NEW.kind<>'card_payment' OR (a.type='bank' AND b.type='card')) AND (NEW.kind<>'internal_transfer' OR (a.type NOT IN ('card','gateway') AND b.type NOT IN ('card','gateway'))) AND (NEW.kind<>'gateway_settlement' OR (a.type='gateway' AND b.type='bank')))
 )) THEN RAISE(ABORT,'incompatible reconciliation evidence') END;
 SELECT CASE WHEN NEW.allocated_minor+coalesce((SELECT sum(allocated_minor) FROM reconciliation_links WHERE workspace_id=NEW.workspace_id AND state='confirmed' AND (left_id=NEW.left_id OR right_id=NEW.left_id)),0)>(SELECT abs(amount_minor) FROM transactions WHERE workspace_id=NEW.workspace_id AND id=NEW.left_id) OR NEW.allocated_minor+coalesce((SELECT sum(allocated_minor) FROM reconciliation_links WHERE workspace_id=NEW.workspace_id AND state='confirmed' AND (left_id=NEW.right_id OR right_id=NEW.right_id)),0)>(SELECT abs(amount_minor) FROM transactions WHERE workspace_id=NEW.workspace_id AND id=NEW.right_id) THEN RAISE(ABORT,'allocation exceeds remaining amount') END;
END;
CREATE TRIGGER reconciliation_apply AFTER INSERT ON reconciliation_links BEGIN
 INSERT INTO audit_events(workspace_id,id,actor,entity_type,entity_id,action,reason,after_json) VALUES(NEW.workspace_id,NEW.id,'local-user','reconciliation',NEW.id,'confirm',NEW.reason,json_object('kind',NEW.kind,'left_id',NEW.left_id,'right_id',NEW.right_id,'allocated_minor',NEW.allocated_minor));
 UPDATE workspace_usage SET ledger_version=ledger_version+1 WHERE workspace_id=NEW.workspace_id;
END;
CREATE TRIGGER reconciliation_undo_guard BEFORE UPDATE OF state ON reconciliation_links BEGIN
 SELECT CASE WHEN OLD.state<>'confirmed' OR NEW.state<>'reversed' OR length(trim(coalesce(NEW.undo_reason,'')))<3 THEN RAISE(ABORT,'cannot undo link') END;
END;
CREATE TRIGGER reconciliation_undo AFTER UPDATE OF state ON reconciliation_links WHEN NEW.state='reversed' BEGIN
 INSERT INTO audit_events(workspace_id,id,actor,entity_type,entity_id,action,reason) VALUES(OLD.workspace_id,OLD.id||':undo','local-user','reconciliation',OLD.id,'undo',NEW.undo_reason);
 UPDATE workspace_usage SET ledger_version=ledger_version+1 WHERE workspace_id=OLD.workspace_id;
END;
