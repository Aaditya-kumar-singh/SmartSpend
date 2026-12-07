-- Versioned mappings and immutable normalized snapshots derived from raw evidence.
CREATE TABLE document_mappings (
 workspace_id TEXT NOT NULL, document_id TEXT NOT NULL, version INTEGER NOT NULL CHECK(version BETWEEN 1 AND 5),
 account_id TEXT NOT NULL, header_id TEXT NOT NULL, config_json TEXT NOT NULL CHECK(json_valid(config_json)),
 expected_revision INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'normalizing' CHECK(state IN ('normalizing','ready')),
 balance_status TEXT CHECK(balance_status IN ('unavailable','passed','mismatch','incomplete')),
 balance_json TEXT CHECK(balance_json IS NULL OR json_valid(balance_json)),
 PRIMARY KEY(workspace_id,document_id,version),
 FOREIGN KEY(workspace_id,document_id) REFERENCES documents(workspace_id,id),
 FOREIGN KEY(workspace_id,account_id) REFERENCES accounts(workspace_id,id),
 FOREIGN KEY(workspace_id,header_id) REFERENCES raw_transactions(workspace_id,id)
) STRICT;
CREATE TRIGGER mapping_insert_guard BEFORE INSERT ON document_mappings BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM documents d JOIN import_jobs j ON j.workspace_id=d.workspace_id AND j.document_id=d.id AND j.generation=1 JOIN raw_transactions r ON r.workspace_id=d.workspace_id AND r.document_id=d.id AND r.id=NEW.header_id WHERE d.workspace_id=NEW.workspace_id AND d.id=NEW.document_id AND d.sha256 IS NOT NULL AND d.revision=NEW.expected_revision AND d.status IN ('needs_mapping','processing','preview_ready') AND j.state='ready') THEN RAISE(ABORT,'stale mapping') END;
 SELECT CASE WHEN NEW.version<>1+coalesce((SELECT max(version) FROM document_mappings WHERE workspace_id=NEW.workspace_id AND document_id=NEW.document_id),0) THEN RAISE(ABORT,'stale mapping version') END;
END;
CREATE TRIGGER mapping_insert_apply AFTER INSERT ON document_mappings BEGIN
 UPDATE documents SET account_id=NEW.account_id,status='processing',revision=revision+1 WHERE workspace_id=NEW.workspace_id AND id=NEW.document_id;
END;
CREATE TABLE normalized_rows (
 workspace_id TEXT NOT NULL, document_id TEXT NOT NULL, version INTEGER NOT NULL, raw_id TEXT NOT NULL,
 disposition TEXT NOT NULL CHECK(disposition IN ('candidate','metadata','invalid')),
 transaction_date TEXT, description TEXT, amount_minor INTEGER CHECK(amount_minor BETWEEN -100000000000 AND 100000000000 AND amount_minor<>0),
 reference_number TEXT, balance_minor INTEGER CHECK(balance_minor BETWEEN -100000000000 AND 100000000000),reason TEXT,
 PRIMARY KEY(workspace_id,document_id,version,raw_id),
 FOREIGN KEY(workspace_id,document_id,version) REFERENCES document_mappings(workspace_id,document_id,version),
 FOREIGN KEY(workspace_id,raw_id) REFERENCES raw_transactions(workspace_id,id),
 CHECK(disposition<>'candidate' OR (transaction_date IS NOT NULL AND description IS NOT NULL AND amount_minor IS NOT NULL))
) STRICT;
CREATE TRIGGER normalize_insert_guard BEFORE INSERT ON normalized_rows BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM document_mappings m JOIN raw_transactions r ON r.workspace_id=m.workspace_id AND r.document_id=m.document_id AND r.id=NEW.raw_id WHERE m.workspace_id=NEW.workspace_id AND m.document_id=NEW.document_id AND m.version=NEW.version AND m.state='normalizing' AND m.version=(SELECT max(version) FROM document_mappings WHERE workspace_id=m.workspace_id AND document_id=m.document_id)) THEN RAISE(ABORT,'stale normalization') END;
END;
CREATE TRIGGER normalized_no_update BEFORE UPDATE ON normalized_rows BEGIN SELECT RAISE(ABORT,'immutable normalized snapshot'); END;
CREATE TRIGGER mapping_ready_guard BEFORE UPDATE OF state ON document_mappings WHEN NEW.state='ready' BEGIN
 SELECT CASE WHEN OLD.state<>'normalizing' OR NEW.balance_status IS NULL OR NEW.version<>(SELECT max(version) FROM document_mappings WHERE workspace_id=NEW.workspace_id AND document_id=NEW.document_id) OR (SELECT count(*) FROM normalized_rows WHERE workspace_id=NEW.workspace_id AND document_id=NEW.document_id AND version=NEW.version)<>(SELECT count(*) FROM raw_transactions WHERE workspace_id=NEW.workspace_id AND document_id=NEW.document_id AND generation=1) THEN RAISE(ABORT,'normalization incomplete') END;
END;
CREATE TRIGGER mapping_ready_apply AFTER UPDATE OF state ON document_mappings WHEN NEW.state='ready' BEGIN
 UPDATE documents SET status='preview_ready',revision=revision+1 WHERE workspace_id=NEW.workspace_id AND id=NEW.document_id;
END;
CREATE TABLE ledger_approvals (
 workspace_id TEXT NOT NULL, document_id TEXT NOT NULL, version INTEGER NOT NULL, raw_id TEXT NOT NULL,
 transaction_id TEXT NOT NULL, type TEXT NOT NULL, reason TEXT NOT NULL,
 PRIMARY KEY(workspace_id,raw_id), UNIQUE(workspace_id,transaction_id),
 FOREIGN KEY(workspace_id,document_id,version,raw_id) REFERENCES normalized_rows(workspace_id,document_id,version,raw_id)
) STRICT;
CREATE TRIGGER approval_guard BEFORE INSERT ON ledger_approvals BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM normalized_rows n JOIN document_mappings m ON m.workspace_id=n.workspace_id AND m.document_id=n.document_id AND m.version=n.version JOIN documents d ON d.workspace_id=m.workspace_id AND d.id=m.document_id WHERE n.workspace_id=NEW.workspace_id AND n.document_id=NEW.document_id AND n.version=NEW.version AND n.raw_id=NEW.raw_id AND n.disposition='candidate' AND m.state='ready' AND m.balance_status IN ('passed','unavailable') AND d.status IN ('preview_ready','partially_committed','committed') AND m.version=(SELECT max(version) FROM document_mappings WHERE workspace_id=m.workspace_id AND document_id=m.document_id)) THEN RAISE(ABORT,'approval blocked') END;
 -- Conservative overlap guard: defer plausible cross-document duplicates until reconciliation.
 SELECT CASE WHEN EXISTS(SELECT 1 FROM normalized_rows n JOIN document_mappings m ON m.workspace_id=n.workspace_id AND m.document_id=n.document_id AND m.version=n.version JOIN accounts a ON a.workspace_id=m.workspace_id AND a.id=m.account_id JOIN transactions t ON t.workspace_id=m.workspace_id AND t.account_id=m.account_id AND t.currency=a.currency AND t.amount_minor=n.amount_minor AND t.transaction_date BETWEEN date(n.transaction_date,'-3 days') AND date(n.transaction_date,'+3 days') JOIN transaction_sources s ON s.workspace_id=t.workspace_id AND s.transaction_id=t.id JOIN raw_transactions r ON r.workspace_id=s.workspace_id AND r.id=s.raw_id WHERE n.workspace_id=NEW.workspace_id AND n.document_id=NEW.document_id AND n.version=NEW.version AND n.raw_id=NEW.raw_id AND r.document_id<>NEW.document_id AND t.superseded_by IS NULL) THEN RAISE(ABORT,'possible overlapping transaction') END;
END;
CREATE TRIGGER approval_apply AFTER INSERT ON ledger_approvals BEGIN
 INSERT INTO transactions(workspace_id,id,account_id,transaction_date,description,amount_minor,currency,type,payment_method,reference_number,review_status)
 SELECT n.workspace_id,NEW.transaction_id,m.account_id,n.transaction_date,n.description,n.amount_minor,a.currency,NEW.type,'unknown',n.reference_number,'approved'
 FROM normalized_rows n JOIN document_mappings m ON m.workspace_id=n.workspace_id AND m.document_id=n.document_id AND m.version=n.version JOIN accounts a ON a.workspace_id=m.workspace_id AND a.id=m.account_id WHERE n.workspace_id=NEW.workspace_id AND n.document_id=NEW.document_id AND n.version=NEW.version AND n.raw_id=NEW.raw_id;
 INSERT INTO transaction_sources(workspace_id,raw_id,transaction_id,link_reason) VALUES(NEW.workspace_id,NEW.raw_id,NEW.transaction_id,'approved');
 INSERT INTO audit_events(workspace_id,id,actor,entity_type,entity_id,action,reason,after_json) VALUES(NEW.workspace_id,NEW.transaction_id,'local-user','transaction',NEW.transaction_id,'approve',NEW.reason,json_object('raw_id',NEW.raw_id,'version',NEW.version,'type',NEW.type));
 UPDATE documents SET status=CASE WHEN NOT EXISTS(SELECT 1 FROM normalized_rows n WHERE n.workspace_id=NEW.workspace_id AND n.document_id=NEW.document_id AND n.version=NEW.version AND (n.disposition='invalid' OR (n.disposition='candidate' AND NOT EXISTS(SELECT 1 FROM ledger_approvals l WHERE l.workspace_id=n.workspace_id AND l.raw_id=n.raw_id)))) THEN 'committed' ELSE 'partially_committed' END,revision=revision+1 WHERE workspace_id=NEW.workspace_id AND id=NEW.document_id;
END;
