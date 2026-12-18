/**
 * SNVIBE 2% Commission Engine
 *
 * Business Rule:
 * SNVIBE charges a flat 2% commission on the TOTAL AGREED DEAL AMOUNT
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

/**
 * Commission keeps paise precision so it matches the database exactly:
 * bookings.commission_amount is GENERATED as ROUND(total_deal_amount * rate, 2).
 * (e.g. a Rs 12,345 deal gives Rs 246.90, not a whole-rupee 247.)
 * The bookings table is the source of truth; the commissions ledger copies its values.
 */
export function calculateCommission(totalDealAmount: number): CommissionBreakdown {
  const safeAmount =
    Number.isFinite(totalDealAmount) && totalDealAmount > 0
      ? Math.min(MAX_DEAL_AMOUNT_INR, Math.round(totalDealAmount))
      : 0;
  // Integer paise arithmetic avoids floating-point drift
  const totalPaise = safeAmount * 100;
  const commissionPaise = Math.round(totalPaise * SNVORA_COMMISSION_RATE);
  const commissionAmount = commissionPaise / 100;
  const providerNetAmount = Math.max(0, (totalPaise - commissionPaise) / 100);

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
  // Show paise only when there are some, so Rs 246.90 is not displayed as Rs 247.
  const hasPaise = Math.abs(safe * 100 - Math.round(safe) * 100) > 0.5;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: hasPaise ? 2 : 0,
    maximumFractionDigits: hasPaise ? 2 : 0,
  }).format(safe);
}
