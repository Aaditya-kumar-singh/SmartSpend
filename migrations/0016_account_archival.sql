-- Reversible account archival; never delete linked source or ledger history.
ALTER TABLE accounts ADD COLUMN archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN(0,1));
CREATE TRIGGER account_archived_mapping_guard BEFORE INSERT ON document_mappings
WHEN EXISTS (SELECT 1 FROM accounts WHERE workspace_id=NEW.workspace_id AND id=NEW.account_id AND archived=1)
BEGIN
 SELECT RAISE(ABORT,'archived account cannot receive new mappings');
END;
