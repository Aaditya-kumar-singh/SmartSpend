-- Explicit, atomic discard of uncommitted imports only. Retain a minimal tombstone
-- without filename, source contents or hash. Never remove ledger-linked evidence.
CREATE TABLE document_discards (
 workspace_id TEXT NOT NULL REFERENCES workspaces(id),
 document_id TEXT NOT NULL,
 expected_revision INTEGER NOT NULL CHECK(expected_revision>0),
 discarded_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(workspace_id,document_id)
) STRICT;
CREATE TRIGGER discard_guard BEFORE INSERT ON document_discards BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM documents d WHERE d.workspace_id=NEW.workspace_id AND d.id=NEW.document_id AND d.revision=NEW.expected_revision AND d.status NOT IN ('committed','partially_committed')) THEN RAISE(ABORT,'discard stale or protected') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM ledger_approvals WHERE workspace_id=NEW.workspace_id AND document_id=NEW.document_id)
 OR EXISTS(SELECT 1 FROM overlap_decisions WHERE workspace_id=NEW.workspace_id AND document_id=NEW.document_id)
 OR EXISTS(SELECT 1 FROM reversal_decisions WHERE workspace_id=NEW.workspace_id AND document_id=NEW.document_id)
 OR EXISTS(SELECT 1 FROM source_corrections WHERE workspace_id=NEW.workspace_id AND document_id=NEW.document_id)
 OR EXISTS(SELECT 1 FROM transaction_sources s JOIN raw_transactions r ON r.workspace_id=s.workspace_id AND r.id=s.raw_id WHERE r.workspace_id=NEW.workspace_id AND r.document_id=NEW.document_id)
 OR EXISTS(SELECT 1 FROM staged_transactions s JOIN raw_transactions r ON r.workspace_id=s.workspace_id AND r.id=s.raw_id WHERE r.workspace_id=NEW.workspace_id AND r.document_id=NEW.document_id AND s.state='approved')
 THEN RAISE(ABORT,'discard protected evidence') END;
END;
DROP TRIGGER verified_chunks_no_delete;
CREATE TRIGGER verified_chunks_no_delete BEFORE DELETE ON document_chunks
WHEN EXISTS(SELECT 1 FROM documents WHERE workspace_id=OLD.workspace_id AND id=OLD.document_id AND sha256 IS NOT NULL)
 AND NOT EXISTS(SELECT 1 FROM document_discards WHERE workspace_id=OLD.workspace_id AND document_id=OLD.document_id)
BEGIN SELECT RAISE(ABORT,'verified source deletion requires dedicated service'); END;
CREATE TRIGGER discard_apply AFTER INSERT ON document_discards BEGIN
 DELETE FROM staged_transactions WHERE workspace_id=NEW.workspace_id AND raw_id IN (SELECT id FROM raw_transactions WHERE workspace_id=NEW.workspace_id AND document_id=NEW.document_id);
 DELETE FROM normalized_rows WHERE workspace_id=NEW.workspace_id AND document_id=NEW.document_id;
 DELETE FROM document_mappings WHERE workspace_id=NEW.workspace_id AND document_id=NEW.document_id;
 DELETE FROM raw_transactions WHERE workspace_id=NEW.workspace_id AND document_id=NEW.document_id;
 DELETE FROM import_jobs WHERE workspace_id=NEW.workspace_id AND document_id=NEW.document_id;
 DELETE FROM document_chunks WHERE workspace_id=NEW.workspace_id AND document_id=NEW.document_id;
 DELETE FROM documents WHERE workspace_id=NEW.workspace_id AND id=NEW.document_id;
END;
