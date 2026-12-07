-- A retained source can point to a pending reversal after undo. It is not approved.
CREATE TRIGGER document_committed_requires_approved_sources AFTER UPDATE OF status ON documents
WHEN NEW.status='committed' AND EXISTS(
 SELECT 1 FROM normalized_rows n LEFT JOIN transaction_sources s ON s.workspace_id=n.workspace_id AND s.raw_id=n.raw_id
 LEFT JOIN transactions t ON t.workspace_id=s.workspace_id AND t.id=s.transaction_id
 WHERE n.workspace_id=NEW.workspace_id AND n.document_id=NEW.id
 AND n.version=(SELECT max(version) FROM document_mappings WHERE workspace_id=NEW.workspace_id AND document_id=NEW.id)
 AND (n.disposition='invalid' OR (n.disposition='candidate' AND (t.id IS NULL OR t.review_status<>'approved')))
)
BEGIN UPDATE documents SET status='partially_committed' WHERE workspace_id=NEW.workspace_id AND id=NEW.id; END;
