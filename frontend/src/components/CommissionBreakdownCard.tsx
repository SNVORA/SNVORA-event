import { ShieldCheck } from "lucide-react";
import { calculateCommission, formatINR } from "@/lib/commission";

interface Props {
  totalDealAmount: number;
  title?: string;
  compact?: boolean;
}

export function CommissionBreakdownCard({
  totalDealAmount,
  title = "SNVIBE Deal & 2% Commission Breakdown",
  compact = false,
}: Props) {
  const breakdown = calculateCommission(totalDealAmount);

  return (
    <div
      className={`rounded-2xl border border-gold-400/40 bg-gradient-to-br from-lavender-50 via-white to-gold-50/40 ${
        compact ? "p-4" : "p-5"
      }`}
    >
      <div className="flex items-center gap-2 text-plum-950">
        <ShieldCheck className="h-4 w-4 text-gold-500" />
        <h4 className="text-xs font-bold uppercase tracking-wider">{title}</h4>
      </div>

      <div className="mt-3 space-y-2 text-sm">
        <div className="flex items-center justify-between text-slate-700">
          <span>Total Agreed Deal Amount</span>
          <span className="font-semibold text-plum-950">
            {formatINR(breakdown.totalDealAmount)}
          </span>
        </div>
        <div className="flex items-center justify-between text-slate-600">
          <span>SNVIBE Platform Commission (2%)</span>
          <span className="font-semibold text-plum-800">
            − {formatINR(breakdown.commissionAmount)}
          </span>
        </div>
        <div className="flex items-center justify-between border-t border-gold-400/30 pt-2 text-base font-bold text-plum-950">
          <span>Provider Net Payable</span>
          <span className="text-emerald-700">
            {formatINR(breakdown.providerNetAmount)}
          </span>
        </div>
      </div>

      {!compact && (
        <p className="mt-2.5 text-[11px] leading-relaxed text-slate-500">
          Calculated on the full agreed deal amount (never just the advance), before any
          other applicable taxes or gateway charges.
        </p>
      )}
    </div>
  );
}
