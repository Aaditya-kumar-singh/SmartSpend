-- Supabase identity-scoped workspaces. Bound initial pilot to two accounts; never copy demo data.
CREATE TRIGGER supabase_workspace_cap BEFORE INSERT ON workspaces WHEN NEW.id GLOB 'supabase-*' AND NOT EXISTS(SELECT 1 FROM workspaces WHERE id=NEW.id) BEGIN
 SELECT CASE WHEN length(NEW.id)<>73 OR substr(NEW.id,10) GLOB '*[^0-9a-f]*' OR (SELECT count(*) FROM workspaces WHERE id GLOB 'supabase-*')>=2 THEN RAISE(ABORT,'authenticated pilot workspace cap') END;
END;
CREATE TRIGGER supabase_workspace_defaults AFTER INSERT ON workspaces WHEN NEW.id GLOB 'supabase-*' BEGIN
 INSERT INTO classification_settings(workspace_id) VALUES(NEW.id);
 INSERT INTO categories(workspace_id,id,name,normalized_name) VALUES
 (NEW.id,'food','Food & Dining','food dining'),(NEW.id,'travel','Travel & Transportation','travel transportation'),
 (NEW.id,'shopping','Shopping','shopping'),(NEW.id,'entertainment','Entertainment','entertainment'),
 (NEW.id,'utilities','Utilities & Bills','utilities bills'),(NEW.id,'health','Healthcare','healthcare'),
 (NEW.id,'subscriptions','Subscriptions','subscriptions'),(NEW.id,'housing','Rent & Housing','rent housing'),
 (NEW.id,'charges','Financial Charges','financial charges'),(NEW.id,'cash','Cash Withdrawals','cash withdrawals'),
 (NEW.id,'transfers','Transfers','transfers'),(NEW.id,'groceries','Groceries','groceries'),
 (NEW.id,'income','Income','income'),(NEW.id,'others','Others','others'),(NEW.id,'uncategorized','Uncategorized','uncategorized');
END;
CREATE TRIGGER supabase_audit_actor AFTER INSERT ON audit_events WHEN NEW.workspace_id GLOB 'supabase-*' AND NEW.actor='local-user' BEGIN
 UPDATE audit_events SET actor=NEW.workspace_id WHERE workspace_id=NEW.workspace_id AND id=NEW.id;
END;
