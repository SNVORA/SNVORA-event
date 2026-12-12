/**
 * SNVORA 2% Commission Engine
 *
 * Business Rule:
 * SNVORA charges a flat 2% commission on the TOTAL AGREED DEAL AMOUNT
 * for every successful deal generated through the platform (never only on advance).
 */

export const SNVORA_COMMISSION_RATE = 0.02;
export const MAX_DEAL_AMOUNT_INR = 1_000_000_000;

export interface CommissionBreakdown {
  totalDealAmount: number;
  commissionRate: number;
  commissionPercentLabel: string;
  commissionAmount: number;
  providerNetAmount: number;
}

export function calculateCommission(totalDealAmount: number): CommissionBreakdown {
  const safeAmount =
    Number.isFinite(totalDealAmount) && totalDealAmount > 0
      ? Math.min(MAX_DEAL_AMOUNT_INR, Math.round(totalDealAmount))
      : 0;
  // Integer paise calculation avoids floating-point rounding drift
  const totalPaise = safeAmount * 100;
  const commissionPaise = Math.round((totalPaise * 2) / 100);
  const commissionAmount = Math.round(commissionPaise / 100);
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
