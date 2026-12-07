-- Expand the confirmed-account pilot without exposing existing workspaces.
-- Shared logical budgets prevent the higher account count multiplying evidence limits.
DROP TRIGGER supabase_workspace_cap;
CREATE TRIGGER supabase_workspace_cap BEFORE INSERT ON workspaces WHEN NEW.id GLOB 'supabase-*' AND NOT EXISTS(SELECT 1 FROM workspaces WHERE id=NEW.id) BEGIN
 SELECT CASE WHEN length(NEW.id)<>73 OR substr(NEW.id,10) GLOB '*[^0-9a-f]*' THEN RAISE(ABORT,'invalid authenticated workspace id') END;
 SELECT CASE WHEN (SELECT count(*) FROM workspaces WHERE id GLOB 'supabase-*')>=10 THEN RAISE(ABORT,'authenticated workspace capacity reached') END;
END;
CREATE TRIGGER supabase_shared_budget BEFORE UPDATE OF source_bytes,raw_bytes,raw_rows,canonical_rows ON workspace_usage
 WHEN NEW.workspace_id GLOB 'supabase-*' AND (NEW.source_bytes>OLD.source_bytes OR NEW.raw_bytes>OLD.raw_bytes OR NEW.raw_rows>OLD.raw_rows OR NEW.canonical_rows>OLD.canonical_rows) BEGIN
 SELECT CASE WHEN
 (NEW.source_bytes+NEW.raw_bytes>OLD.source_bytes+OLD.raw_bytes AND
 (SELECT coalesce(sum(source_bytes+raw_bytes),0) FROM workspace_usage WHERE workspace_id GLOB 'supabase-*')+NEW.source_bytes+NEW.raw_bytes-OLD.source_bytes-OLD.raw_bytes>209715200)
 OR (NEW.raw_rows>OLD.raw_rows AND (SELECT coalesce(sum(raw_rows),0) FROM workspace_usage WHERE workspace_id GLOB 'supabase-*')+NEW.raw_rows-OLD.raw_rows>100000)
 OR (NEW.canonical_rows>OLD.canonical_rows AND (SELECT coalesce(sum(canonical_rows),0) FROM workspace_usage WHERE workspace_id GLOB 'supabase-*')+NEW.canonical_rows-OLD.canonical_rows>20000)
 THEN RAISE(ABORT,'authenticated shared storage budget exceeded') END;
END;
