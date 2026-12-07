-- SmartSpend initial local D1 schema. Do not apply remotely without authorization.
CREATE TABLE currencies (
  code TEXT PRIMARY KEY CHECK(length(code)=3),
  exponent INTEGER NOT NULL CHECK(exponent BETWEEN 0 AND 3)
) STRICT;
INSERT INTO currencies VALUES ('INR',2),('USD',2),('EUR',2),('GBP',2),('AUD',2),('CAD',2),('SGD',2),('AED',2),('CHF',2),('CNY',2),('HKD',2),('JPY',0),('KRW',0),('KWD',3),('BHD',3),('OMR',3);

CREATE TABLE workspaces (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, reporting_currency TEXT NOT NULL REFERENCES currencies(code),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;
CREATE TABLE workspace_usage (
  workspace_id TEXT PRIMARY KEY REFERENCES workspaces(id),
  source_bytes INTEGER NOT NULL DEFAULT 0 CHECK(source_bytes BETWEEN 0 AND 104857600),
  canonical_rows INTEGER NOT NULL DEFAULT 0 CHECK(canonical_rows BETWEEN 0 AND 10000),
  ledger_version INTEGER NOT NULL DEFAULT 0 CHECK(ledger_version >= 0)
) STRICT;
CREATE TRIGGER workspace_usage_init AFTER INSERT ON workspaces BEGIN
  INSERT INTO workspace_usage(workspace_id) VALUES(NEW.id);
END;
CREATE TABLE accounts (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id), id TEXT NOT NULL,
  institution TEXT NOT NULL, name TEXT NOT NULL, masked_identifier TEXT,
  type TEXT NOT NULL CHECK(type IN ('bank','card','cash','wallet','gateway')),
  currency TEXT NOT NULL REFERENCES currencies(code),
  owner_confirmed INTEGER NOT NULL DEFAULT 0 CHECK(owner_confirmed IN(0,1)),
  revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>0),
  PRIMARY KEY(workspace_id,id), UNIQUE(workspace_id,id,currency)
) STRICT;
CREATE TABLE documents (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id), id TEXT NOT NULL,
  account_id TEXT, filename TEXT NOT NULL CHECK(length(filename) BETWEEN 1 AND 255),
  mime TEXT NOT NULL, byte_size INTEGER NOT NULL CHECK(byte_size BETWEEN 1 AND 5242880),
  expected_sha256 TEXT NOT NULL CHECK(length(expected_sha256)=64 AND expected_sha256 NOT GLOB '*[^0-9a-f]*'),
  sha256 TEXT CHECK(sha256 IS NULL OR sha256=expected_sha256),
  type TEXT CHECK(type IN ('bank','card','payment')),
  status TEXT NOT NULL DEFAULT 'uploading' CHECK(status IN ('uploading','verified','processing','needs_mapping','needs_password','preview_ready','partially_committed','committed','failed','paused')),
  revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(workspace_id,id), UNIQUE(workspace_id,sha256),
  FOREIGN KEY(workspace_id,account_id) REFERENCES accounts(workspace_id,id)
) STRICT;
CREATE TRIGGER documents_reserve AFTER INSERT ON documents BEGIN
  UPDATE workspace_usage SET source_bytes=source_bytes+NEW.byte_size WHERE workspace_id=NEW.workspace_id;
END;
CREATE TRIGGER documents_size_immutable BEFORE UPDATE OF byte_size,workspace_id,id,expected_sha256 ON documents
WHEN NEW.byte_size<>OLD.byte_size OR NEW.workspace_id<>OLD.workspace_id OR NEW.id<>OLD.id OR NEW.expected_sha256<>OLD.expected_sha256
BEGIN SELECT RAISE(ABORT,'immutable document identity'); END;
CREATE TRIGGER documents_release AFTER DELETE ON documents BEGIN
  UPDATE workspace_usage SET source_bytes=source_bytes-OLD.byte_size WHERE workspace_id=OLD.workspace_id;
END;
CREATE TABLE document_chunks (
  workspace_id TEXT NOT NULL, document_id TEXT NOT NULL,
  ordinal INTEGER NOT NULL CHECK(ordinal BETWEEN 0 AND 39),
  bytes BLOB NOT NULL CHECK(length(bytes) BETWEEN 1 AND 131072),
  sha256 TEXT NOT NULL CHECK(length(sha256)=64 AND sha256 NOT GLOB '*[^0-9a-f]*'),
  PRIMARY KEY(workspace_id,document_id,ordinal),
  FOREIGN KEY(workspace_id,document_id) REFERENCES documents(workspace_id,id)
) STRICT;
CREATE TRIGGER chunks_insert_guard BEFORE INSERT ON document_chunks BEGIN
  SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM documents d WHERE d.workspace_id=NEW.workspace_id AND d.id=NEW.document_id AND d.sha256 IS NULL AND NEW.ordinal*131072<d.byte_size AND length(NEW.bytes)=min(131072,d.byte_size-NEW.ordinal*131072)) THEN RAISE(ABORT,'invalid chunk or finalized document') END;
END;
CREATE TRIGGER chunks_no_update BEFORE UPDATE ON document_chunks BEGIN SELECT RAISE(ABORT,'immutable chunk'); END;
CREATE TRIGGER documents_finalize_guard BEFORE UPDATE OF sha256 ON documents WHEN NEW.sha256 IS NOT NULL AND OLD.sha256 IS NULL BEGIN
  SELECT CASE WHEN (SELECT coalesce(sum(length(bytes)),0) FROM document_chunks WHERE workspace_id=NEW.workspace_id AND document_id=NEW.id)<>NEW.byte_size THEN RAISE(ABORT,'incomplete source') END;
END;
CREATE TRIGGER documents_hash_immutable BEFORE UPDATE OF sha256 ON documents WHEN OLD.sha256 IS NOT NULL AND NEW.sha256 IS NOT OLD.sha256 BEGIN SELECT RAISE(ABORT,'immutable verified digest'); END;
-- Server still must compute chunk and full-file hashes; SQL length checks are not cryptographic verification.

CREATE TABLE parser_profiles (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id), id TEXT NOT NULL, version INTEGER NOT NULL CHECK(version>0),
  name TEXT NOT NULL, mapping_json TEXT NOT NULL CHECK(json_valid(mapping_json)),
  PRIMARY KEY(workspace_id,id,version)
) STRICT;
CREATE TABLE import_jobs (
  workspace_id TEXT NOT NULL, document_id TEXT NOT NULL, generation INTEGER NOT NULL CHECK(generation>0),
  profile_id TEXT, profile_version INTEGER,
  state TEXT NOT NULL CHECK(state IN ('uploading','extracting','staging','ready','paused','failed','complete')),
  expected_rows INTEGER CHECK(expected_rows BETWEEN 0 AND 10000),
  revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>0),
  PRIMARY KEY(workspace_id,document_id,generation),
  FOREIGN KEY(workspace_id,document_id) REFERENCES documents(workspace_id,id),
  FOREIGN KEY(workspace_id,profile_id,profile_version) REFERENCES parser_profiles(workspace_id,id,version),
  CHECK((profile_id IS NULL)=(profile_version IS NULL))
) STRICT;
CREATE TABLE raw_transactions (
  workspace_id TEXT NOT NULL, id TEXT NOT NULL, document_id TEXT NOT NULL, generation INTEGER NOT NULL,
  locator_key TEXT NOT NULL, locator_json TEXT NOT NULL CHECK(json_valid(locator_json)),
  raw_json TEXT NOT NULL CHECK(json_valid(raw_json)),
  disposition TEXT NOT NULL CHECK(disposition IN ('candidate','metadata','invalid')),
  reason TEXT,
  PRIMARY KEY(workspace_id,id), UNIQUE(workspace_id,document_id,generation,locator_key),
  FOREIGN KEY(workspace_id,document_id,generation) REFERENCES import_jobs(workspace_id,document_id,generation)
) STRICT;
CREATE TRIGGER raw_insert_verified BEFORE INSERT ON raw_transactions BEGIN
  SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM documents WHERE workspace_id=NEW.workspace_id AND id=NEW.document_id AND sha256 IS NOT NULL) THEN RAISE(ABORT,'source not verified') END;
END;
CREATE TRIGGER raw_no_update BEFORE UPDATE ON raw_transactions BEGIN SELECT RAISE(ABORT,'immutable raw source'); END;
CREATE TABLE staged_transactions (
  workspace_id TEXT NOT NULL, id TEXT NOT NULL, raw_id TEXT NOT NULL,
  candidate_json TEXT NOT NULL CHECK(json_valid(candidate_json)), issues_json TEXT NOT NULL CHECK(json_valid(issues_json)),
  state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','approved','rejected')),
  revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>0),
  PRIMARY KEY(workspace_id,id), UNIQUE(workspace_id,raw_id),
  FOREIGN KEY(workspace_id,raw_id) REFERENCES raw_transactions(workspace_id,id)
) STRICT;
CREATE TABLE categories (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id), id TEXT NOT NULL, name TEXT NOT NULL,
  normalized_name TEXT NOT NULL, archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN(0,1)),
  PRIMARY KEY(workspace_id,id), UNIQUE(workspace_id,normalized_name)
) STRICT;
CREATE TABLE merchants (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id), id TEXT NOT NULL, name TEXT NOT NULL,
  PRIMARY KEY(workspace_id,id)
) STRICT;
CREATE TABLE transactions (
  workspace_id TEXT NOT NULL, id TEXT NOT NULL, account_id TEXT NOT NULL,
  transaction_date TEXT NOT NULL CHECK(length(transaction_date)=10 AND transaction_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]' AND date(transaction_date) IS NOT NULL AND date(transaction_date)=transaction_date AND substr(transaction_date,1,4)<>'0000'),
  posting_date TEXT, value_date TEXT,
  description TEXT NOT NULL, effective_description TEXT, merchant_id TEXT,
  amount_minor INTEGER NOT NULL CHECK(amount_minor BETWEEN -100000000000 AND 100000000000 AND amount_minor<>0),
  currency TEXT NOT NULL REFERENCES currencies(code),
  type TEXT NOT NULL CHECK(type IN ('purchase','fee','interest_charge','income','interest_income','purchase_refund','reversal','internal_transfer','card_payment','cash_withdrawal','gateway_sale','gateway_refund','gateway_fee','gateway_settlement','unknown')),
  category_id TEXT, payment_method TEXT NOT NULL, reference_number TEXT,
  review_status TEXT NOT NULL CHECK(review_status IN ('pending','approved','rejected')),
  extraction_confidence REAL CHECK(extraction_confidence BETWEEN 0 AND 1),
  classification_confidence REAL CHECK(classification_confidence BETWEEN 0 AND 1),
  superseded_by TEXT, revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>0),
  PRIMARY KEY(workspace_id,id),
  FOREIGN KEY(workspace_id,account_id,currency) REFERENCES accounts(workspace_id,id,currency),
  FOREIGN KEY(workspace_id,category_id) REFERENCES categories(workspace_id,id),
  FOREIGN KEY(workspace_id,merchant_id) REFERENCES merchants(workspace_id,id),
  FOREIGN KEY(workspace_id,superseded_by) REFERENCES transactions(workspace_id,id),
  CHECK(superseded_by IS NULL OR superseded_by<>id),
  CHECK(type<>'unknown' OR review_status<>'approved'),
  CHECK(type NOT IN ('purchase','fee','interest_charge','cash_withdrawal','gateway_refund','gateway_fee') OR amount_minor<0),
  CHECK(type NOT IN ('income','interest_income','purchase_refund','gateway_sale') OR amount_minor>0)
) STRICT;
CREATE TRIGGER transactions_count_insert AFTER INSERT ON transactions BEGIN
  UPDATE workspace_usage SET canonical_rows=canonical_rows+1,ledger_version=ledger_version+1 WHERE workspace_id=NEW.workspace_id;
END;
CREATE TRIGGER transactions_identity BEFORE UPDATE OF workspace_id,id,description ON transactions
WHEN NEW.workspace_id<>OLD.workspace_id OR NEW.id<>OLD.id OR NEW.description<>OLD.description BEGIN SELECT RAISE(ABORT,'immutable transaction source identity'); END;
CREATE TRIGGER transactions_version_update AFTER UPDATE ON transactions BEGIN
  UPDATE workspace_usage SET ledger_version=ledger_version+1 WHERE workspace_id=NEW.workspace_id;
END;
CREATE TRIGGER transactions_count_delete AFTER DELETE ON transactions BEGIN
  UPDATE workspace_usage SET canonical_rows=canonical_rows-1,ledger_version=ledger_version+1 WHERE workspace_id=OLD.workspace_id;
END;
CREATE INDEX tx_account_date ON transactions(workspace_id,account_id,transaction_date,id);
CREATE INDEX tx_status_date ON transactions(workspace_id,review_status,transaction_date,id);
CREATE INDEX tx_match ON transactions(workspace_id,currency,amount_minor,transaction_date);
CREATE TABLE transaction_sources (
  workspace_id TEXT NOT NULL, raw_id TEXT NOT NULL, transaction_id TEXT NOT NULL, link_reason TEXT NOT NULL,
  PRIMARY KEY(workspace_id,raw_id),
  FOREIGN KEY(workspace_id,raw_id) REFERENCES raw_transactions(workspace_id,id),
  FOREIGN KEY(workspace_id,transaction_id) REFERENCES transactions(workspace_id,id)
) STRICT;
CREATE TABLE audit_events (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id), id TEXT NOT NULL, actor TEXT NOT NULL,
  entity_type TEXT NOT NULL, entity_id TEXT NOT NULL, action TEXT NOT NULL, reason TEXT NOT NULL,
  before_json TEXT CHECK(before_json IS NULL OR json_valid(before_json)),
  after_json TEXT CHECK(after_json IS NULL OR json_valid(after_json)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(workspace_id,id)
) STRICT;
CREATE TABLE idempotency_requests (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id), operation TEXT NOT NULL, key TEXT NOT NULL,
  payload_hash TEXT NOT NULL, response_json TEXT NOT NULL CHECK(json_valid(response_json)),
  PRIMARY KEY(workspace_id,operation,key)
) STRICT;
