import { describe,it,expect } from "vitest";
import { transactionDateSchema, transactionCandidateSchema } from "../../shared/contracts";
const row = {accountId:"aabbccdd-1234-4321-8234-123456789abc",transactionDate:"2026-11-15",description:"Synthetic purchase",amount:"-840.00",currency:"INR",type:"purchase",paymentMethod:"UPI",reference:null};
describe("transaction contract",()=>{
  it("accepts valid candidate",()=>expect(transactionCandidateSchema.safeParse(row).success).toBe(true));
  it("rejects wrong sign and zero",()=>{for(const amount of ["840.00","0","0.001"])expect(transactionCandidateSchema.safeParse({...row,amount}).success).toBe(false)});
  it("does not silently accept unknown fields",()=>expect(transactionCandidateSchema.safeParse({...row,extra:true}).success).toBe(false));
  it("validates actual calendar days",()=>{
    expect(transactionDateSchema.safeParse("2024-02-29").success).toBe(true);
    for(const date of ["2026-02-29","2026-04-31","15/11/2026","0000-01-01"])expect(transactionDateSchema.safeParse(date).success).toBe(false);
  });
});
