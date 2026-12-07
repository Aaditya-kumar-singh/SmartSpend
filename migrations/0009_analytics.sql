-- Expense semantics per 03: gateway fee is an expense; merchant fee is a diagnostic subset.
DROP VIEW ledger_metric_rows;
CREATE VIEW ledger_metric_rows AS
 SELECT t.*,CASE WHEN t.type IN ('purchase','fee','interest_charge','gateway_fee') THEN -t.amount_minor ELSE 0 END AS gross_expense_minor,
 CASE WHEN t.type='purchase_refund' THEN t.amount_minor ELSE 0 END AS refund_minor,
 CASE WHEN t.type='reversal' AND o.type IN ('purchase','fee','interest_charge') THEN t.amount_minor ELSE 0 END AS expense_reversal_minor,
 CASE WHEN t.type IN ('income','interest_income') THEN t.amount_minor WHEN t.type='reversal' AND o.type IN ('income','interest_income') THEN t.amount_minor ELSE 0 END AS income_minor,
 CASE WHEN t.type='reversal' AND o.type IN ('income','interest_income') THEN -t.amount_minor ELSE 0 END AS income_reversal_minor
 FROM transactions t LEFT JOIN reversal_decisions d ON d.workspace_id=t.workspace_id AND d.reversal_id=t.id AND d.state='confirmed' LEFT JOIN transactions o ON o.workspace_id=d.workspace_id AND o.id=d.original_id
 WHERE t.review_status='approved' AND t.superseded_by IS NULL AND (t.type<>'reversal' OR d.id IS NOT NULL);
CREATE VIEW reporting_allocations AS
 -- Non-refunds: linked reversals inherit the original category and merchant.
 SELECT t.workspace_id,t.id,coalesce(CASE WHEN t.type='reversal' THEN o.category_id ELSE t.category_id END,'uncategorized') category_id,
 CASE WHEN t.type='reversal' THEN o.merchant_id ELSE t.merchant_id END merchant_id,
 t.gross_expense_minor gross,t.refund_minor refund,t.expense_reversal_minor reversal,t.income_minor income,
 CASE WHEN t.type IN ('gateway_sale','gateway_refund') THEN t.amount_minor ELSE 0 END merchant_income,
 CASE WHEN t.type='gateway_fee' THEN -t.amount_minor ELSE 0 END merchant_fee
 FROM ledger_metric_rows t LEFT JOIN reversal_decisions d ON d.workspace_id=t.workspace_id AND d.reversal_id=t.id AND d.state='confirmed' LEFT JOIN transactions o ON o.workspace_id=d.workspace_id AND o.id=d.original_id WHERE t.type<>'purchase_refund'
 UNION ALL
 SELECT t.workspace_id,t.id,coalesce(o.category_id,'uncategorized'),o.merchant_id,0,l.allocated_minor,0,0,0,0
 FROM ledger_metric_rows t JOIN reconciliation_links l ON l.workspace_id=t.workspace_id AND l.right_id=t.id AND l.state='confirmed' AND l.kind='purchase_refund' JOIN transactions o ON o.workspace_id=l.workspace_id AND o.id=l.left_id WHERE t.type='purchase_refund'
 UNION ALL
 SELECT t.workspace_id,t.id,coalesce(t.category_id,'uncategorized'),t.merchant_id,0,t.amount_minor-coalesce(sum(l.allocated_minor),0),0,0,0,0
 FROM ledger_metric_rows t LEFT JOIN reconciliation_links l ON l.workspace_id=t.workspace_id AND l.right_id=t.id AND l.kind='purchase_refund' AND l.state='confirmed' WHERE t.type='purchase_refund' GROUP BY t.workspace_id,t.id HAVING t.amount_minor>coalesce(sum(l.allocated_minor),0);
CREATE INDEX report_date ON transactions(workspace_id,currency,transaction_date,id);
CREATE INDEX sources_by_transaction ON transaction_sources(workspace_id,transaction_id);
CREATE TRIGGER report_doc_insert AFTER INSERT ON documents BEGIN UPDATE workspace_usage SET ledger_version=ledger_version+1 WHERE workspace_id=NEW.workspace_id; END;
CREATE TRIGGER report_doc_update AFTER UPDATE ON documents BEGIN UPDATE workspace_usage SET ledger_version=ledger_version+1 WHERE workspace_id=NEW.workspace_id; END;
CREATE TRIGGER report_doc_delete AFTER DELETE ON documents BEGIN UPDATE workspace_usage SET ledger_version=ledger_version+1 WHERE workspace_id=OLD.workspace_id; END;
