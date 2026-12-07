-- Stage 6B: audited corrections without changing source bytes or normalized snapshots.
CREATE TABLE transaction_corrections (
 workspace_id TEXT NOT NULL,id TEXT NOT NULL,transaction_id TEXT NOT NULL,expected_revision INTEGER NOT NULL,
 corrected_date TEXT NOT NULL,corrected_description TEXT NOT NULL,amount_minor INTEGER NOT NULL,type TEXT NOT NULL,payment_method TEXT NOT NULL,
 reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 3 AND 300),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(workspace_id,id),FOREIGN KEY(workspace_id,transaction_id) REFERENCES transactions(workspace_id,id)
) STRICT;
CREATE TRIGGER transaction_correction_guard BEFORE INSERT ON transaction_corrections BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM transactions t WHERE t.workspace_id=NEW.workspace_id AND t.id=NEW.transaction_id AND t.revision=NEW.expected_revision AND t.review_status='approved' AND t.superseded_by IS NULL AND t.type<>'reversal' AND NEW.type NOT IN ('reversal','unknown')
 AND NOT EXISTS(SELECT 1 FROM reconciliation_links l WHERE l.workspace_id=t.workspace_id AND l.state='confirmed' AND (l.left_id=t.id OR l.right_id=t.id))
 AND NOT EXISTS(SELECT 1 FROM reversal_decisions r WHERE r.workspace_id=t.workspace_id AND r.state='confirmed' AND (r.original_id=t.id OR r.reversal_id=t.id))
 AND NOT EXISTS(SELECT 1 FROM overlap_decisions o WHERE o.workspace_id=t.workspace_id AND o.state='confirmed' AND o.transaction_id=t.id)
 AND NOT EXISTS(SELECT 1 FROM gateway_batch_members b WHERE b.workspace_id=t.workspace_id AND b.transaction_id=t.id AND b.active=1)
 AND (SELECT count(*) FROM transaction_sources s WHERE s.workspace_id=t.workspace_id AND s.transaction_id=t.id)=1
 AND ((NEW.amount_minor=t.amount_minor AND NEW.corrected_date=t.transaction_date) OR (
 NOT EXISTS(SELECT 1 FROM transaction_sources s JOIN raw_transactions r ON r.workspace_id=s.workspace_id AND r.id=s.raw_id JOIN document_mappings m ON m.workspace_id=r.workspace_id AND m.document_id=r.document_id WHERE s.workspace_id=t.workspace_id AND s.transaction_id=t.id AND m.version=(SELECT max(version) FROM document_mappings WHERE workspace_id=m.workspace_id AND document_id=m.document_id) AND m.balance_status IS NOT 'unavailable')
 AND NOT EXISTS(SELECT 1 FROM transactions other JOIN transaction_sources os ON os.workspace_id=other.workspace_id AND os.transaction_id=other.id JOIN raw_transactions rr ON rr.workspace_id=os.workspace_id AND rr.id=os.raw_id JOIN transaction_sources own ON own.workspace_id=t.workspace_id AND own.transaction_id=t.id JOIN raw_transactions sr ON sr.workspace_id=own.workspace_id AND sr.id=own.raw_id WHERE other.workspace_id=t.workspace_id AND other.id<>t.id AND other.account_id=t.account_id AND other.currency=t.currency AND other.amount_minor=NEW.amount_minor AND other.transaction_date BETWEEN date(NEW.corrected_date,'-3 days') AND date(NEW.corrected_date,'+3 days') AND other.superseded_by IS NULL AND rr.document_id<>sr.document_id)
 ))) THEN RAISE(ABORT,'correction blocked by stale revision, balance or reconciliation evidence') END;
END;
CREATE TRIGGER transaction_correction_apply AFTER INSERT ON transaction_corrections BEGIN
 INSERT INTO audit_events(workspace_id,id,actor,entity_type,entity_id,action,reason,before_json,after_json)
 SELECT NEW.workspace_id,NEW.id,'local-user','transaction',t.id,'correct',NEW.reason,json_object('date',t.transaction_date,'description',coalesce(t.effective_description,t.description),'amount_minor',t.amount_minor,'type',t.type,'payment_method',t.payment_method,'revision',t.revision),json_object('date',NEW.corrected_date,'description',NEW.corrected_description,'amount_minor',NEW.amount_minor,'type',NEW.type,'payment_method',NEW.payment_method,'revision',t.revision+1) FROM transactions t WHERE t.workspace_id=NEW.workspace_id AND t.id=NEW.transaction_id;
 UPDATE transactions SET transaction_date=NEW.corrected_date,effective_description=NEW.corrected_description,amount_minor=NEW.amount_minor,type=NEW.type,payment_method=NEW.payment_method,revision=revision+1,
 category_id=CASE WHEN type<>NEW.type THEN NULL ELSE category_id END,merchant_id=CASE WHEN type<>NEW.type THEN NULL ELSE merchant_id END
 WHERE workspace_id=NEW.workspace_id AND id=NEW.transaction_id;
 DELETE FROM classification_state WHERE workspace_id=NEW.workspace_id AND transaction_id=NEW.transaction_id AND EXISTS(SELECT 1 FROM audit_events a WHERE a.workspace_id=NEW.workspace_id AND a.id=NEW.id AND json_extract(a.before_json,'$.type')<>NEW.type);
END;
CREATE TABLE source_corrections (
 workspace_id TEXT NOT NULL,id TEXT NOT NULL,document_id TEXT NOT NULL,version INTEGER NOT NULL,raw_id TEXT NOT NULL,transaction_id TEXT NOT NULL,
 corrected_date TEXT NOT NULL,corrected_description TEXT NOT NULL,amount_minor INTEGER NOT NULL,type TEXT NOT NULL,
 reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 3 AND 300),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(workspace_id,id),UNIQUE(workspace_id,raw_id),FOREIGN KEY(workspace_id,document_id,version,raw_id) REFERENCES normalized_rows(workspace_id,document_id,version,raw_id)
) STRICT;
CREATE TRIGGER source_correction_guard BEFORE INSERT ON source_corrections BEGIN
 SELECT CASE WHEN NEW.type IN ('unknown','reversal') OR NOT EXISTS(SELECT 1 FROM normalized_rows n JOIN document_mappings m ON m.workspace_id=n.workspace_id AND m.document_id=n.document_id AND m.version=n.version JOIN documents d ON d.workspace_id=n.workspace_id AND d.id=n.document_id JOIN accounts a ON a.workspace_id=m.workspace_id AND a.id=m.account_id
 WHERE n.workspace_id=NEW.workspace_id AND n.document_id=NEW.document_id AND n.version=NEW.version AND n.raw_id=NEW.raw_id AND n.disposition IN ('invalid','candidate') AND m.state='ready' AND m.balance_status='unavailable' AND d.status IN ('preview_ready','partially_committed') AND m.version=(SELECT max(version) FROM document_mappings WHERE workspace_id=m.workspace_id AND document_id=m.document_id)
 AND NOT EXISTS(SELECT 1 FROM transaction_sources WHERE workspace_id=n.workspace_id AND raw_id=n.raw_id)
 AND NOT EXISTS(SELECT 1 FROM transactions t JOIN transaction_sources s ON s.workspace_id=t.workspace_id AND s.transaction_id=t.id JOIN raw_transactions r ON r.workspace_id=s.workspace_id AND r.id=s.raw_id WHERE t.workspace_id=n.workspace_id AND t.account_id=m.account_id AND t.currency=a.currency AND t.amount_minor=NEW.amount_minor AND t.transaction_date BETWEEN date(NEW.corrected_date,'-3 days') AND date(NEW.corrected_date,'+3 days') AND t.superseded_by IS NULL AND r.document_id<>n.document_id)
 ) THEN RAISE(ABORT,'source correction blocked: balance, overlap or stale source') END;
END;
CREATE TRIGGER source_correction_apply AFTER INSERT ON source_corrections BEGIN
 INSERT INTO transactions(workspace_id,id,account_id,transaction_date,description,effective_description,amount_minor,currency,type,payment_method,reference_number,review_status)
 SELECT NEW.workspace_id,NEW.transaction_id,m.account_id,NEW.corrected_date,coalesce(n.description,'Invalid source row (see original evidence)'),NEW.corrected_description,NEW.amount_minor,a.currency,NEW.type,'unknown',n.reference_number,'approved' FROM normalized_rows n JOIN raw_transactions r ON r.workspace_id=n.workspace_id AND r.id=n.raw_id JOIN document_mappings m ON m.workspace_id=n.workspace_id AND m.document_id=n.document_id AND m.version=n.version JOIN accounts a ON a.workspace_id=m.workspace_id AND a.id=m.account_id WHERE n.workspace_id=NEW.workspace_id AND n.document_id=NEW.document_id AND n.version=NEW.version AND n.raw_id=NEW.raw_id;
 INSERT INTO transaction_sources(workspace_id,raw_id,transaction_id,link_reason) VALUES(NEW.workspace_id,NEW.raw_id,NEW.transaction_id,'reviewed correction');
 INSERT INTO audit_events(workspace_id,id,actor,entity_type,entity_id,action,reason,before_json,after_json)
 SELECT NEW.workspace_id,NEW.id,'local-user','transaction',NEW.transaction_id,'correct source and approve',NEW.reason,json_object('raw_id',NEW.raw_id,'disposition',n.disposition,'date',n.transaction_date,'amount_minor',n.amount_minor,'description',n.description),json_object('date',NEW.corrected_date,'amount_minor',NEW.amount_minor,'description',NEW.corrected_description,'type',NEW.type) FROM normalized_rows n WHERE n.workspace_id=NEW.workspace_id AND n.document_id=NEW.document_id AND n.version=NEW.version AND n.raw_id=NEW.raw_id;
 UPDATE documents SET status='committed',revision=revision+1 WHERE workspace_id=NEW.workspace_id AND id=NEW.document_id;
END;
DROP TRIGGER document_committed_requires_approved_sources;
CREATE TRIGGER document_committed_requires_approved_sources AFTER UPDATE OF status ON documents
WHEN NEW.status='committed' AND EXISTS(SELECT 1 FROM normalized_rows n LEFT JOIN transaction_sources s ON s.workspace_id=n.workspace_id AND s.raw_id=n.raw_id LEFT JOIN transactions t ON t.workspace_id=s.workspace_id AND t.id=s.transaction_id WHERE n.workspace_id=NEW.workspace_id AND n.document_id=NEW.id AND n.version=(SELECT max(version) FROM document_mappings WHERE workspace_id=n.workspace_id AND document_id=n.document_id) AND n.disposition IN ('candidate','invalid') AND (t.id IS NULL OR t.review_status<>'approved'))
BEGIN UPDATE documents SET status='partially_committed' WHERE workspace_id=NEW.workspace_id AND id=NEW.id; END;
CREATE TRIGGER document_partial_can_complete AFTER UPDATE OF status ON documents
WHEN NEW.status='partially_committed' AND EXISTS(SELECT 1 FROM normalized_rows WHERE workspace_id=NEW.workspace_id AND document_id=NEW.id AND disposition IN ('candidate','invalid')) AND NOT EXISTS(SELECT 1 FROM normalized_rows n LEFT JOIN transaction_sources s ON s.workspace_id=n.workspace_id AND s.raw_id=n.raw_id LEFT JOIN transactions t ON t.workspace_id=s.workspace_id AND t.id=s.transaction_id WHERE n.workspace_id=NEW.workspace_id AND n.document_id=NEW.id AND n.version=(SELECT max(version) FROM document_mappings WHERE workspace_id=n.workspace_id AND document_id=n.document_id) AND n.disposition IN ('candidate','invalid') AND (t.id IS NULL OR t.review_status<>'approved'))
BEGIN UPDATE documents SET status='committed' WHERE workspace_id=NEW.workspace_id AND id=NEW.id; END;
