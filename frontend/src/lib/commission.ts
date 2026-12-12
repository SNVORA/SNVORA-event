/**
 * SNVORA 2% Commission Engine
 *
 * Business Rule:
 * SNVORA charges a flat 2% commission on the TOTAL AGREED DEAL AMOUNT
 * for every successful deal generated through the platform (never only on advance).
 *
 * Example:
 * Total Deal Amount = ₹50,000
 * SNVORA Commission (2%) = ₹1,000
 * Provider Net Payable = ₹49,000 (before any other applicable charges)
 */

export const SNVORA_COMMISSION_RATE = 0.02;

export interface CommissionBreakdown {
  totalDealAmount: number;
  commissionRate: number;
  commissionPercentLabel: string;
  commissionAmount: number;
  providerNetAmount: number;
}

export function calculateCommission(totalDealAmount: number): CommissionBreakdown {
  const safeAmount = Number.isFinite(totalDealAmount) && totalDealAmount > 0 ? Math.round(totalDealAmount) : 0;
  const commissionAmount = Math.round(safeAmount * SNVORA_COMMISSION_RATE);
  const providerNetAmount = Math.max(0, safeAmount - commissionAmount);

  return {
    totalDealAmount: safeAmount,
    commissionRate: SNVORA_COMMISSION_RATE,
    commissionPercentLabel: "2%",
    commissionAmount,
    providerNetAmount,
  };
}

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(safe);
}
