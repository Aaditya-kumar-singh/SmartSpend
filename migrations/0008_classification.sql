-- Local classification metadata, independent of economic transaction revisions.
INSERT INTO categories(workspace_id,id,name,normalized_name) VALUES
('local-demo','food','Food & Dining','food dining'),
('local-demo','travel','Travel & Transportation','travel transportation'),
('local-demo','shopping','Shopping','shopping'),
('local-demo','entertainment','Entertainment','entertainment'),
('local-demo','utilities','Utilities & Bills','utilities bills'),
('local-demo','health','Healthcare','healthcare'),
('local-demo','subscriptions','Subscriptions','subscriptions'),
('local-demo','housing','Rent & Housing','rent housing'),
('local-demo','charges','Financial Charges','financial charges'),
('local-demo','cash','Cash Withdrawals','cash withdrawals'),
('local-demo','transfers','Transfers','transfers'),
('local-demo','groceries','Groceries','groceries'),
('local-demo','income','Income','income'),
('local-demo','others','Others','others'),
('local-demo','uncategorized','Uncategorized','uncategorized');
CREATE TABLE classification_settings (
 workspace_id TEXT PRIMARY KEY REFERENCES workspaces(id),version INTEGER NOT NULL DEFAULT 1
) STRICT;
INSERT INTO classification_settings(workspace_id) VALUES('local-demo');
CREATE TABLE classification_rules (
 workspace_id TEXT NOT NULL,id TEXT NOT NULL,pattern TEXT NOT NULL CHECK(length(pattern) BETWEEN 3 AND 120),
 mode TEXT NOT NULL CHECK(mode IN ('exact','contains')),account_id TEXT,type TEXT NOT NULL,
 priority INTEGER NOT NULL CHECK(priority BETWEEN 1 AND 100),
 category_id TEXT,merchant_name TEXT,enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN(0,1)),
 reason TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(workspace_id,id),FOREIGN KEY(workspace_id,account_id) REFERENCES accounts(workspace_id,id),
 FOREIGN KEY(workspace_id,category_id) REFERENCES categories(workspace_id,id),
 CHECK(category_id IS NOT NULL OR merchant_name IS NOT NULL)
) STRICT;
CREATE TRIGGER rule_cap BEFORE INSERT ON classification_rules BEGIN
 SELECT CASE WHEN (SELECT count(*) FROM classification_rules WHERE workspace_id=NEW.workspace_id)>=100 THEN RAISE(ABORT,'rule limit') END;
END;
CREATE TRIGGER category_cap BEFORE INSERT ON categories BEGIN
 SELECT CASE WHEN (SELECT count(*) FROM categories WHERE workspace_id=NEW.workspace_id)>=100 THEN RAISE(ABORT,'category limit') END;
END;
CREATE TRIGGER rule_version_insert AFTER INSERT ON classification_rules BEGIN
 UPDATE classification_settings SET version=version+1 WHERE workspace_id=NEW.workspace_id;
 INSERT INTO audit_events(workspace_id,id,actor,entity_type,entity_id,action,reason,after_json) VALUES(NEW.workspace_id,NEW.id||':rule','local-user','rule',NEW.id,'create',NEW.reason,json_object('pattern',NEW.pattern,'category_id',NEW.category_id,'merchant_name',NEW.merchant_name));
END;
CREATE TRIGGER rule_version_disable AFTER UPDATE OF enabled ON classification_rules WHEN NEW.enabled<>OLD.enabled BEGIN
 UPDATE classification_settings SET version=version+1 WHERE workspace_id=NEW.workspace_id;
 INSERT INTO audit_events(workspace_id,id,actor,entity_type,entity_id,action,reason) VALUES(NEW.workspace_id,NEW.id||':disabled','local-user','rule',NEW.id,'disable','User disabled rule');
END;
CREATE TRIGGER category_version_insert AFTER INSERT ON categories BEGIN
 UPDATE classification_settings SET version=version+1 WHERE workspace_id=NEW.workspace_id;
 INSERT INTO audit_events(workspace_id,id,actor,entity_type,entity_id,action,reason) VALUES(NEW.workspace_id,NEW.id||':category','local-user','category',NEW.id,'create','User created category');
END;
CREATE TRIGGER category_version_archive AFTER UPDATE OF archived ON categories WHEN NEW.archived<>OLD.archived BEGIN
 UPDATE classification_settings SET version=version+1 WHERE workspace_id=NEW.workspace_id;
 INSERT INTO audit_events(workspace_id,id,actor,entity_type,entity_id,action,reason) VALUES(NEW.workspace_id,NEW.id||':archived','local-user','category',NEW.id,'archive','User archived category');
END;
CREATE TABLE classification_state (
 workspace_id TEXT NOT NULL,transaction_id TEXT NOT NULL,revision INTEGER NOT NULL CHECK(revision>0),
 source TEXT NOT NULL CHECK(source IN ('manual','rule','alias','pattern','inherited')),reason TEXT NOT NULL,
 PRIMARY KEY(workspace_id,transaction_id),FOREIGN KEY(workspace_id,transaction_id) REFERENCES transactions(workspace_id,id)
) STRICT;
CREATE TABLE classification_commands (
 workspace_id TEXT NOT NULL,id TEXT NOT NULL,settings_version INTEGER NOT NULL,
 changes_json TEXT NOT NULL CHECK(json_valid(changes_json) AND json_type(changes_json)='array' AND json_array_length(changes_json) BETWEEN 1 AND 10),
 reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 3 AND 300),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(workspace_id,id)
) STRICT;
CREATE TRIGGER classification_command_guard BEFORE INSERT ON classification_commands BEGIN
 SELECT CASE WHEN NEW.settings_version<>(SELECT version FROM classification_settings WHERE workspace_id=NEW.workspace_id) OR (SELECT count(DISTINCT json_extract(value,'$.id')) FROM json_each(NEW.changes_json))<>json_array_length(NEW.changes_json) OR (SELECT count(*) FROM json_each(NEW.changes_json) j JOIN transactions t ON t.workspace_id=NEW.workspace_id AND t.id=json_extract(j.value,'$.id') LEFT JOIN classification_state s ON s.workspace_id=t.workspace_id AND s.transaction_id=t.id JOIN categories c ON c.workspace_id=t.workspace_id AND c.id=json_extract(j.value,'$.categoryId') AND c.archived=0 WHERE t.review_status='approved' AND t.superseded_by IS NULL AND t.revision=json_extract(j.value,'$.transactionRevision') AND coalesce(s.revision,0)=json_extract(j.value,'$.revision') AND (json_extract(j.value,'$.source')='manual' OR coalesce(s.source,'')<>'manual'))<>json_array_length(NEW.changes_json) THEN RAISE(ABORT,'stale or invalid classification batch') END;
END;
CREATE TRIGGER classification_command_apply AFTER INSERT ON classification_commands BEGIN
 INSERT INTO merchants(workspace_id,id,name) SELECT NEW.workspace_id,json_extract(value,'$.merchantKey'),json_extract(value,'$.merchant') FROM json_each(NEW.changes_json) WHERE json_extract(value,'$.merchantKey') IS NOT NULL ON CONFLICT(workspace_id,id) DO NOTHING;
 INSERT INTO audit_events(workspace_id,id,actor,entity_type,entity_id,action,reason,before_json,after_json)
 SELECT NEW.workspace_id,NEW.id||':'||t.id,'local-user','transaction',t.id,'classify',NEW.reason,json_object('category_id',t.category_id,'merchant_id',t.merchant_id,'payment_method',t.payment_method,'revision',coalesce(s.revision,0)),j.value FROM json_each(NEW.changes_json) j JOIN transactions t ON t.workspace_id=NEW.workspace_id AND t.id=json_extract(j.value,'$.id') LEFT JOIN classification_state s ON s.workspace_id=t.workspace_id AND s.transaction_id=t.id;
 UPDATE transactions SET category_id=(SELECT json_extract(value,'$.categoryId') FROM json_each(NEW.changes_json) WHERE json_extract(value,'$.id')=transactions.id),merchant_id=(SELECT json_extract(value,'$.merchantKey') FROM json_each(NEW.changes_json) WHERE json_extract(value,'$.id')=transactions.id),payment_method=(SELECT json_extract(value,'$.paymentMethod') FROM json_each(NEW.changes_json) WHERE json_extract(value,'$.id')=transactions.id) WHERE workspace_id=NEW.workspace_id AND id IN (SELECT json_extract(value,'$.id') FROM json_each(NEW.changes_json));
 INSERT INTO classification_state(workspace_id,transaction_id,revision,source,reason) SELECT NEW.workspace_id,json_extract(value,'$.id'),json_extract(value,'$.revision')+1,json_extract(value,'$.source'),json_extract(value,'$.explanation') FROM json_each(NEW.changes_json) WHERE 1 ON CONFLICT(workspace_id,transaction_id) DO UPDATE SET revision=excluded.revision,source=excluded.source,reason=excluded.reason;
END;
