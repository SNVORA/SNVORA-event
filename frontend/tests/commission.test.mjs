import { test } from "node:test";
import assert from "node:assert/strict";
import { calculateCommission, formatINR } from "../src/lib/commission.ts";

test("commission keeps paise so it matches the database generated column", () => {
  // bookings.commission_amount = ROUND(12345 * 0.02, 2) = 246.90
  const result = calculateCommission(12345);
  assert.equal(result.commissionAmount, 246.9);
  assert.equal(result.providerNetAmount, 12098.1);
});

test("whole-rupee commissions are unchanged", () => {
  const result = calculateCommission(50000);
  assert.equal(result.commissionAmount, 1000);
  assert.equal(result.providerNetAmount, 49000);
});

test("invalid amounts produce zero", () => {
  assert.equal(calculateCommission(-5).commissionAmount, 0);
  assert.equal(calculateCommission(Number.NaN).totalDealAmount, 0);
});

test("commission plus provider net always equals the deal total", () => {
  for (const amount of [1, 99, 1234, 12345, 99999, 250001, 1_000_000_000]) {
    const r = calculateCommission(amount);
    const sum = Math.round((r.commissionAmount + r.providerNetAmount) * 100) / 100;
    assert.equal(sum, r.totalDealAmount, `amount ${amount}`);
  }
});

test("formatINR shows paise only when present", () => {
  assert.match(formatINR(246.9), /246\.90/);
  assert.doesNotMatch(formatINR(1000), /\./);
});
