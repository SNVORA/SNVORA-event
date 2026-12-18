import React from "react";

export function SnvoraLogo({
  light = false,
  size = "md",
}: {
  light?: boolean;
  size?: "sm" | "md" | "lg";
}) {
  const iconDim = size === "lg" ? "h-11 w-11" : size === "sm" ? "h-8 w-8" : "h-9 w-9";
  const textSize = size === "lg" ? "text-2xl" : size === "sm" ? "text-lg" : "text-xl";

  return (
    <div className="inline-flex items-center gap-2.5">
      <div
        className={`relative flex ${iconDim} items-center justify-center rounded-xl bg-gradient-to-br from-plum-900 via-plum-800 to-plum-700 shadow-sm ring-1 ring-gold-400/50`}
      >
        <svg
          viewBox="0 0 36 36"
          fill="none"
          className="h-6 w-6"
          aria-hidden="true"
        >
          <path
            d="M18 4L21.5 13.5L31 17L21.5 20.5L18 30L14.5 20.5L5 17L14.5 13.5L18 4Z"
            stroke="#D4AF37"
            strokeWidth="1.75"
            fill="rgba(212,175,55,0.18)"
          />
          <circle cx="18" cy="17" r="3" fill="#F8ECC7" />
        </svg>
      </div>
      <div className="leading-none">
        <span
          className={`block font-display ${textSize} font-bold tracking-[0.14em] ${
            light ? "text-white" : "text-plum-950"
          }`}
        >
          SNVIBE
        </span>
        <span
          className={`block text-[9px] font-medium uppercase tracking-[0.22em] ${
            light ? "text-gold-300" : "text-plum-700/80"
          }`}
        >
          Every Celebration
        </span>
      </div>
    </div>
  );
}
