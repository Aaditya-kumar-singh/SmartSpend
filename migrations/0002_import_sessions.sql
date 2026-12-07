-- Local workspace only until authentication is implemented.
INSERT INTO workspaces(id,name,reporting_currency) VALUES('local-demo','Local workspace','INR');
CREATE UNIQUE INDEX document_expected_hash ON documents(workspace_id,expected_sha256);
CREATE TRIGGER verified_chunks_no_delete BEFORE DELETE ON document_chunks
WHEN EXISTS(SELECT 1 FROM documents WHERE workspace_id=OLD.workspace_id AND id=OLD.document_id AND sha256 IS NOT NULL)
BEGIN SELECT RAISE(ABORT,'verified source deletion requires dedicated service'); END;
