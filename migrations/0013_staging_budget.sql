-- Raw evidence budget: 50,000 rows and 100 MiB serialized evidence per workspace.
-- Backfill existing usage without destroying older evidence; over-budget workspaces
-- retain read/discard access and cannot add evidence until below both limits.
ALTER TABLE workspace_usage ADD COLUMN raw_rows INTEGER NOT NULL DEFAULT 0 CHECK(raw_rows>=0);
ALTER TABLE workspace_usage ADD COLUMN raw_bytes INTEGER NOT NULL DEFAULT 0 CHECK(raw_bytes>=0);
UPDATE workspace_usage SET
 raw_rows=(SELECT count(*) FROM raw_transactions r WHERE r.workspace_id=workspace_usage.workspace_id),
 raw_bytes=(SELECT coalesce(sum(length(CAST(locator_key AS BLOB))+length(CAST(locator_json AS BLOB))+length(CAST(raw_json AS BLOB))+length(CAST(coalesce(reason,'') AS BLOB))),0) FROM raw_transactions r WHERE r.workspace_id=workspace_usage.workspace_id);
CREATE TRIGGER raw_budget_guard BEFORE INSERT ON raw_transactions BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM workspace_usage u WHERE u.workspace_id=NEW.workspace_id AND u.raw_rows<50000 AND u.raw_bytes+length(CAST(NEW.locator_key AS BLOB))+length(CAST(NEW.locator_json AS BLOB))+length(CAST(NEW.raw_json AS BLOB))+length(CAST(coalesce(NEW.reason,'') AS BLOB))<=104857600) THEN RAISE(ABORT,'raw evidence budget exceeded') END;
END;
CREATE TRIGGER raw_budget_insert AFTER INSERT ON raw_transactions BEGIN
 UPDATE workspace_usage SET raw_rows=raw_rows+1,raw_bytes=raw_bytes+length(CAST(NEW.locator_key AS BLOB))+length(CAST(NEW.locator_json AS BLOB))+length(CAST(NEW.raw_json AS BLOB))+length(CAST(coalesce(NEW.reason,'') AS BLOB)) WHERE workspace_id=NEW.workspace_id;
END;
CREATE TRIGGER raw_budget_delete AFTER DELETE ON raw_transactions BEGIN
 UPDATE workspace_usage SET raw_rows=raw_rows-1,raw_bytes=raw_bytes-length(CAST(OLD.locator_key AS BLOB))-length(CAST(OLD.locator_json AS BLOB))-length(CAST(OLD.raw_json AS BLOB))-length(CAST(coalesce(OLD.reason,'') AS BLOB)) WHERE workspace_id=OLD.workspace_id;
END;
