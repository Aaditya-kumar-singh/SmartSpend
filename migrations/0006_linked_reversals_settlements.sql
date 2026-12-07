-- Linked reversals and explicitly balanced merchant settlement batches.
CREATE TABLE reversal_decisions (
 workspace_id TEXT NOT NULL,id TEXT NOT NULL,document_id TEXT NOT NULL,version INTEGER NOT NULL,raw_id TEXT NOT NULL,
 original_id TEXT NOT NULL,original_revision INTEGER NOT NULL,reversal_id TEXT NOT NULL,
 reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 3 AND 300),state TEXT NOT NULL DEFAULT 'confirmed' CHECK(state IN ('confirmed','reversed')),
 undo_reason TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(workspace_id,id),FOREIGN KEY(workspace_id,document_id,version,raw_id) REFERENCES normalized_rows(workspace_id,document_id,version,raw_id),
 FOREIGN KEY(workspace_id,original_id) REFERENCES transactions(workspace_id,id)
) STRICT;
CREATE UNIQUE INDEX reversal_active_source ON reversal_decisions(workspace_id,raw_id) WHERE state='confirmed';
CREATE INDEX reversal_original ON reversal_decisions(workspace_id,original_id,state);
CREATE TRIGGER reversal_guard BEFORE INSERT ON reversal_decisions BEGIN
 SELECT CASE WHEN NEW.state<>'confirmed' OR NOT EXISTS(
 SELECT 1 FROM normalized_rows n JOIN document_mappings m ON m.workspace_id=n.workspace_id AND m.document_id=n.document_id AND m.version=n.version JOIN accounts a ON a.workspace_id=m.workspace_id AND a.id=m.account_id JOIN documents d ON d.workspace_id=n.workspace_id AND d.id=n.document_id JOIN transactions t ON t.workspace_id=n.workspace_id AND t.id=NEW.original_id
 WHERE n.workspace_id=NEW.workspace_id AND n.document_id=NEW.document_id AND n.version=NEW.version AND n.raw_id=NEW.raw_id AND n.disposition='candidate' AND m.state='ready' AND m.balance_status IN ('passed','unavailable') AND m.version=(SELECT max(version) FROM document_mappings WHERE workspace_id=n.workspace_id AND document_id=n.document_id) AND d.status IN ('preview_ready','partially_committed','committed') AND t.revision=NEW.original_revision AND t.review_status='approved' AND t.superseded_by IS NULL AND t.type IN ('purchase','fee','interest_charge','income','interest_income') AND t.account_id=m.account_id AND t.currency=a.currency AND ((t.amount_minor<0 AND n.amount_minor>0) OR (t.amount_minor>0 AND n.amount_minor<0)) AND n.transaction_date BETWEEN t.transaction_date AND date(t.transaction_date,'+90 days')
 AND abs(n.amount_minor)+coalesce((SELECT sum(abs(v.amount_minor)) FROM reversal_decisions x JOIN transactions v ON v.workspace_id=x.workspace_id AND v.id=x.reversal_id WHERE x.workspace_id=t.workspace_id AND x.original_id=t.id AND x.state='confirmed'),0)+coalesce((SELECT sum(l.allocated_minor) FROM reconciliation_links l WHERE l.workspace_id=t.workspace_id AND l.left_id=t.id AND l.kind='purchase_refund' AND l.state='confirmed'),0)<=abs(t.amount_minor)
 AND (NOT EXISTS(SELECT 1 FROM transaction_sources WHERE workspace_id=n.workspace_id AND raw_id=n.raw_id) OR EXISTS(SELECT 1 FROM ledger_approvals l JOIN transactions v ON v.workspace_id=l.workspace_id AND v.id=l.transaction_id WHERE l.workspace_id=n.workspace_id AND l.raw_id=n.raw_id AND l.version=n.version AND l.type='reversal' AND v.id=NEW.reversal_id AND v.review_status='pending'))
 ) THEN RAISE(ABORT,'invalid reversal evidence or excess allocation') END;
END;
CREATE TRIGGER reversal_apply AFTER INSERT ON reversal_decisions BEGIN
 INSERT INTO ledger_approvals(workspace_id,document_id,version,raw_id,transaction_id,type,reason)
 SELECT NEW.workspace_id,NEW.document_id,NEW.version,NEW.raw_id,NEW.reversal_id,'reversal',NEW.reason
 WHERE NOT EXISTS(SELECT 1 FROM ledger_approvals WHERE workspace_id=NEW.workspace_id AND raw_id=NEW.raw_id);
 UPDATE transactions SET review_status='approved',revision=revision+1 WHERE workspace_id=NEW.workspace_id AND id=NEW.reversal_id AND review_status='pending';
 INSERT INTO audit_events(workspace_id,id,actor,entity_type,entity_id,action,reason,after_json) VALUES(NEW.workspace_id,NEW.id,'local-user','reversal',NEW.id,'confirm',NEW.reason,json_object('original_id',NEW.original_id,'reversal_id',NEW.reversal_id,'raw_id',NEW.raw_id));
 UPDATE documents SET status=CASE WHEN EXISTS(SELECT 1 FROM normalized_rows n LEFT JOIN transaction_sources s ON s.workspace_id=n.workspace_id AND s.raw_id=n.raw_id LEFT JOIN transactions t ON t.workspace_id=s.workspace_id AND t.id=s.transaction_id WHERE n.workspace_id=NEW.workspace_id AND n.document_id=NEW.document_id AND n.version=NEW.version AND (n.disposition='invalid' OR (n.disposition='candidate' AND (t.id IS NULL OR t.review_status<>'approved')))) THEN 'partially_committed' ELSE 'committed' END,revision=revision+1 WHERE workspace_id=NEW.workspace_id AND id=NEW.document_id;
END;
CREATE TRIGGER reversal_undo_guard BEFORE UPDATE OF state ON reversal_decisions BEGIN
 SELECT CASE WHEN OLD.state<>'confirmed' OR NEW.state<>'reversed' OR length(trim(coalesce(NEW.undo_reason,'')))<3 OR (SELECT count(*) FROM transaction_sources WHERE workspace_id=OLD.workspace_id AND transaction_id=OLD.reversal_id)<>1 THEN RAISE(ABORT,'cannot undo reversal with dependent sources') END;
END;
CREATE TRIGGER reversal_undo AFTER UPDATE OF state ON reversal_decisions BEGIN
 UPDATE transactions SET review_status='pending',revision=revision+1 WHERE workspace_id=OLD.workspace_id AND id=OLD.reversal_id;
 UPDATE documents SET status='partially_committed',revision=revision+1 WHERE workspace_id=OLD.workspace_id AND id=OLD.document_id;
 INSERT INTO audit_events(workspace_id,id,actor,entity_type,entity_id,action,reason) VALUES(OLD.workspace_id,OLD.id||':undo','local-user','reversal',OLD.id,'undo',NEW.undo_reason);
END;
CREATE TRIGGER refund_reversal_cap BEFORE INSERT ON reconciliation_links WHEN NEW.kind='purchase_refund' BEGIN
 SELECT CASE WHEN NEW.allocated_minor+coalesce((SELECT sum(abs(v.amount_minor)) FROM reversal_decisions x JOIN transactions v ON v.workspace_id=x.workspace_id AND v.id=x.reversal_id WHERE x.workspace_id=NEW.workspace_id AND x.original_id=NEW.left_id AND x.state='confirmed'),0)+coalesce((SELECT sum(allocated_minor) FROM reconciliation_links WHERE workspace_id=NEW.workspace_id AND left_id=NEW.left_id AND state='confirmed' AND kind='purchase_refund'),0)>(SELECT abs(amount_minor) FROM transactions WHERE workspace_id=NEW.workspace_id AND id=NEW.left_id) THEN RAISE(ABORT,'refund plus reversal exceeds purchase') END;
END;
CREATE TABLE gateway_batches (
 workspace_id TEXT NOT NULL,id TEXT NOT NULL,payout_link_id TEXT NOT NULL,component_ids TEXT NOT NULL CHECK(json_valid(component_ids) AND json_type(component_ids)='array' AND json_array_length(component_ids) BETWEEN 1 AND 20),
 reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 3 AND 300),state TEXT NOT NULL DEFAULT 'confirmed' CHECK(state IN ('confirmed','reversed')),undo_reason TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(workspace_id,id),FOREIGN KEY(workspace_id,payout_link_id) REFERENCES reconciliation_links(workspace_id,id)
) STRICT;
CREATE UNIQUE INDEX gateway_active_payout ON gateway_batches(workspace_id,payout_link_id) WHERE state='confirmed';
CREATE TABLE gateway_batch_members (
 workspace_id TEXT NOT NULL,batch_id TEXT NOT NULL,transaction_id TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 1 CHECK(active IN(0,1)),
 PRIMARY KEY(workspace_id,batch_id,transaction_id),FOREIGN KEY(workspace_id,batch_id) REFERENCES gateway_batches(workspace_id,id),FOREIGN KEY(workspace_id,transaction_id) REFERENCES transactions(workspace_id,id)
) STRICT;
CREATE UNIQUE INDEX gateway_active_member ON gateway_batch_members(workspace_id,transaction_id) WHERE active=1;
CREATE TRIGGER gateway_batch_guard BEFORE INSERT ON gateway_batches BEGIN
 SELECT CASE WHEN NEW.state<>'confirmed' OR NOT EXISTS(SELECT 1 FROM reconciliation_links l JOIN transactions p ON p.workspace_id=l.workspace_id AND p.id=l.left_id WHERE l.workspace_id=NEW.workspace_id AND l.id=NEW.payout_link_id AND l.kind='gateway_settlement' AND l.state='confirmed' AND p.reference_number IS NOT NULL AND length(trim(p.reference_number))>0 AND
 (SELECT count(*) FROM json_each(NEW.component_ids) j JOIN transactions t ON t.workspace_id=l.workspace_id AND t.id=j.value WHERE t.account_id=p.account_id AND t.currency=p.currency AND t.review_status='approved' AND t.superseded_by IS NULL AND t.type IN ('gateway_sale','gateway_refund','gateway_fee') AND t.reference_number=p.reference_number AND t.transaction_date BETWEEN date(p.transaction_date,'-90 days') AND p.transaction_date)=json_array_length(NEW.component_ids)
 AND (SELECT count(DISTINCT value) FROM json_each(NEW.component_ids))=json_array_length(NEW.component_ids)
 AND (SELECT sum(t.amount_minor) FROM json_each(NEW.component_ids) j JOIN transactions t ON t.workspace_id=l.workspace_id AND t.id=j.value)=l.allocated_minor
 AND EXISTS(SELECT 1 FROM json_each(NEW.component_ids) j JOIN transactions t ON t.workspace_id=l.workspace_id AND t.id=j.value WHERE t.type='gateway_sale')
 ) THEN RAISE(ABORT,'settlement components do not balance or match reference') END;
END;
CREATE TRIGGER gateway_batch_apply AFTER INSERT ON gateway_batches BEGIN
 INSERT INTO gateway_batch_members(workspace_id,batch_id,transaction_id) SELECT NEW.workspace_id,NEW.id,value FROM json_each(NEW.component_ids);
 INSERT INTO audit_events(workspace_id,id,actor,entity_type,entity_id,action,reason,after_json) VALUES(NEW.workspace_id,NEW.id,'local-user','gateway_batch',NEW.id,'confirm',NEW.reason,json_object('payout_link_id',NEW.payout_link_id,'components',json(NEW.component_ids)));
 UPDATE workspace_usage SET ledger_version=ledger_version+1 WHERE workspace_id=NEW.workspace_id;
END;
CREATE TRIGGER gateway_batch_undo_guard BEFORE UPDATE OF state ON gateway_batches BEGIN
 SELECT CASE WHEN OLD.state<>'confirmed' OR NEW.state<>'reversed' OR length(trim(coalesce(NEW.undo_reason,'')))<3 THEN RAISE(ABORT,'invalid undo') END;
END;
CREATE TRIGGER gateway_batch_undo AFTER UPDATE OF state ON gateway_batches BEGIN
 UPDATE gateway_batch_members SET active=0 WHERE workspace_id=OLD.workspace_id AND batch_id=OLD.id;
 INSERT INTO audit_events(workspace_id,id,actor,entity_type,entity_id,action,reason) VALUES(OLD.workspace_id,OLD.id||':undo','local-user','gateway_batch',OLD.id,'undo',NEW.undo_reason);
 UPDATE workspace_usage SET ledger_version=ledger_version+1 WHERE workspace_id=OLD.workspace_id;
END;
CREATE TRIGGER gateway_payout_undo_guard BEFORE UPDATE OF state ON reconciliation_links WHEN NEW.state='reversed' BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM gateway_batches WHERE workspace_id=OLD.workspace_id AND payout_link_id=OLD.id AND state='confirmed') THEN RAISE(ABORT,'undo settlement batch first') END;
END;
-- Canonical metric contributions. Reversal is effective only while its decision is confirmed.
CREATE VIEW ledger_metric_rows AS
 SELECT t.*,CASE WHEN t.type IN ('purchase','fee','interest_charge') THEN -t.amount_minor ELSE 0 END AS gross_expense_minor,
 CASE WHEN t.type='purchase_refund' THEN t.amount_minor ELSE 0 END AS refund_minor,
 CASE WHEN t.type='reversal' AND o.type IN ('purchase','fee','interest_charge') THEN t.amount_minor ELSE 0 END AS expense_reversal_minor,
 CASE WHEN t.type IN ('income','interest_income') THEN t.amount_minor WHEN t.type='reversal' AND o.type IN ('income','interest_income') THEN t.amount_minor ELSE 0 END AS income_minor,
 CASE WHEN t.type='reversal' AND o.type IN ('income','interest_income') THEN -t.amount_minor ELSE 0 END AS income_reversal_minor
 FROM transactions t LEFT JOIN reversal_decisions d ON d.workspace_id=t.workspace_id AND d.reversal_id=t.id AND d.state='confirmed' LEFT JOIN transactions o ON o.workspace_id=d.workspace_id AND o.id=d.original_id
 WHERE t.review_status='approved' AND t.superseded_by IS NULL AND (t.type<>'reversal' OR d.id IS NOT NULL);
