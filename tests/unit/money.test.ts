import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { parseMinor, formatMinor, toD1Amount, fromD1Integer, MAX_AMOUNT_MINOR } from "../../shared/money";
describe("exact money", () => {
  it("preserves cents and signs", () => {
    expect(parseMinor("-840.05","INR")).toBe(-84005n);
    expect(parseMinor("0.10","INR") + parseMinor("0.20","INR")).toBe(30n);
    expect(formatMinor(-1n,"INR")).toBe("-0.01");
  });
  it("uses currency-specific precision", () => {
    expect(parseMinor("100","JPY")).toBe(100n);
    expect(parseMinor("1.234","KWD")).toBe(1234n);
    expect(() => parseMinor("1.1","JPY")).toThrow();
    expect(() => parseMinor("1.001","INR")).toThrow();
  });
  it.each(["1e3","NaN","Infinity","1,000"," 1","01","+1","1.","--1",""] )("rejects invalid canonical input %s", value => expect(() => parseMinor(value,"INR")).toThrow());
  it("rejects unknown currencies and unsafe ledger values", () => {
    expect(() => parseMinor("1","XYZ")).toThrow();
    expect(() => parseMinor("1","toString")).toThrow();
    expect(() => parseMinor("1000000000.01","INR")).toThrow();
    expect(() => toD1Amount(0n)).toThrow();
    expect(() => fromD1Integer(Number.MAX_SAFE_INTEGER+1)).toThrow();
    expect(toD1Amount(MAX_AMOUNT_MINOR)).toBe(100000000000);
  });
  it("round-trips signed money across supported exponents", () => {
    fc.assert(fc.property(fc.bigInt({min:-MAX_AMOUNT_MINOR,max:MAX_AMOUNT_MINOR}),fc.constantFrom("INR","USD","JPY","KWD"),(minor,currency) => {
      expect(parseMinor(formatMinor(minor,currency),currency)).toBe(minor);
    }), {numRuns:500});
  });
});
