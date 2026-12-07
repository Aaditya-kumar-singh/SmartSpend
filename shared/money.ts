/** Canonical ledger arithmetic. No floating-point currency conversion. */
export const MAX_AMOUNT_MINOR = 100_000_000_000n;
export const MAX_LEDGER_ROWS = 10_000;
export const MAX_AGGREGATE_MINOR = MAX_AMOUNT_MINOR * BigInt(MAX_LEDGER_ROWS);
export const CURRENCY_EXPONENTS = Object.freeze({
  INR: 2, USD: 2, EUR: 2, GBP: 2, AUD: 2, CAD: 2, SGD: 2, AED: 2,
  CHF: 2, CNY: 2, HKD: 2, JPY: 0, KRW: 0, KWD: 3, BHD: 3, OMR: 3,
} as const);
export type Currency = keyof typeof CURRENCY_EXPONENTS;
export function currencyExponent(currency: string): number {
  if (!Object.hasOwn(CURRENCY_EXPONENTS, currency)) throw new RangeError("Unsupported currency");
  return CURRENCY_EXPONENTS[currency as Currency];
}
/** Accept canonical decimal text, not locale-formatted input. Locale mapping is separate. */
export function parseMinor(value: string, currency: string): bigint {
  const exponent = currencyExponent(currency);
  if (typeof value !== "string" || value.length > 32 || !/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value)) {
    throw new TypeError("Invalid canonical amount");
  }
  const negative = value.startsWith("-");
  const [whole, fraction = ""] = (negative ? value.slice(1) : value).split(".");
  if (fraction.length > exponent) throw new RangeError("Excess currency precision");
  const magnitude = BigInt(whole!) * (10n ** BigInt(exponent)) + BigInt(fraction.padEnd(exponent, "0") || "0");
  if (magnitude > MAX_AMOUNT_MINOR) throw new RangeError("Amount exceeds ledger limit");
  return negative ? -magnitude : magnitude;
}
export function formatMinor(minor: bigint, currency: string): string {
  const exponent = currencyExponent(currency);
  if (typeof minor !== "bigint") throw new TypeError("Expected bigint");
  if (minor > MAX_AGGREGATE_MINOR || minor < -MAX_AGGREGATE_MINOR) throw new RangeError("Aggregate exceeds ledger limit");
  const sign = minor < 0n ? "-" : "";
  const digits = (minor < 0n ? -minor : minor).toString().padStart(exponent + 1, "0");
  return exponent ? sign + digits.slice(0, -exponent) + "." + digits.slice(-exponent) : sign + digits;
}
export function toD1Amount(minor: bigint): number {
  if (typeof minor !== "bigint" || minor === 0n || minor > MAX_AMOUNT_MINOR || minor < -MAX_AMOUNT_MINOR) throw new RangeError("Invalid ledger amount");
  const value = Number(minor);
  if (!Number.isSafeInteger(value)) throw new RangeError("Unsafe D1 amount");
  return value;
}
export function fromD1Integer(value: number): bigint {
  if (!Number.isSafeInteger(value)) throw new RangeError("Unsafe D1 integer");
  const minor = BigInt(value);
  if (minor > MAX_AGGREGATE_MINOR || minor < -MAX_AGGREGATE_MINOR) throw new RangeError("Aggregate exceeds ledger limit");
  return minor;
}
