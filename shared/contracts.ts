import { z } from "zod";
import { currencyExponent, parseMinor, toD1Amount } from "./money";
export const currencySchema = z.string().refine(value => {
  try { currencyExponent(value); return true; } catch { return false; }
}, "Unsupported currency");
export const transactionDateSchema = z.string().refine(value => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, "Invalid ISO financial date");
export const transactionTypeSchema = z.enum(["purchase","fee","interest_charge","income","interest_income","purchase_refund","reversal","internal_transfer","card_payment","cash_withdrawal","gateway_sale","gateway_refund","gateway_fee","gateway_settlement","unknown"]);
export const transactionCandidateSchema = z.object({
  accountId: z.uuid(), transactionDate: transactionDateSchema,
  description: z.string().min(1).max(4096), amount: z.string().max(32), currency: currencySchema,
  type: transactionTypeSchema, paymentMethod: z.string().min(1).max(64),
  reference: z.string().max(256).nullable(),
}).strict().superRefine((row, ctx) => {
  try {
    const amount = parseMinor(row.amount, row.currency);
    toD1Amount(amount);
    const debit = ["purchase","fee","interest_charge","cash_withdrawal","gateway_refund","gateway_fee"];
    const credit = ["income","interest_income","purchase_refund","gateway_sale"];
    if ((debit.includes(row.type) && amount > 0n) || (credit.includes(row.type) && amount < 0n)) throw new Error("Direction/type mismatch");
  } catch (error) { ctx.addIssue({ code: "custom", path: ["amount"], message: error instanceof Error ? error.message : "Invalid amount" }); }
});
export type TransactionCandidate = z.infer<typeof transactionCandidateSchema>;
