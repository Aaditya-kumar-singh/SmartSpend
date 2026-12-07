CREATE TRIGGER raw_stage_guard BEFORE INSERT ON raw_transactions BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM import_jobs WHERE workspace_id=NEW.workspace_id AND document_id=NEW.document_id AND generation=NEW.generation AND state='staging') THEN RAISE(ABORT,'staging closed') END;
 SELECT CASE WHEN (SELECT count(*) FROM raw_transactions WHERE workspace_id=NEW.workspace_id AND document_id=NEW.document_id AND generation=NEW.generation)>=10000 THEN RAISE(ABORT,'row limit') END;
END;
CREATE TRIGGER stage_complete_guard BEFORE UPDATE OF state,expected_rows ON import_jobs WHEN NEW.state='ready' BEGIN
 SELECT CASE WHEN NEW.expected_rows IS NULL OR NEW.expected_rows<1 OR NEW.expected_rows<>(SELECT count(*) FROM raw_transactions WHERE workspace_id=NEW.workspace_id AND document_id=NEW.document_id AND generation=NEW.generation) THEN RAISE(ABORT,'row count mismatch') END;
END;
