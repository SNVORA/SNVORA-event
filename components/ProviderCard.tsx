import Link from "next/link";
import { MapPin, Star, ArrowUpRight, CheckCircle2 } from "lucide-react";
import { ProviderRecord } from "@/types";
import { formatINR } from "@/lib/commission";

export function ProviderCard({ provider }: { provider: ProviderRecord }) {
  const previewImages = provider.portfolioImages.slice(0, 3);

  return (
    <article className="snvora-card group flex flex-col overflow-hidden">
      {/* Cover + Profile Image */}
      <div className="relative h-48 overflow-hidden bg-plum-950">
        <img
          src={provider.coverImage || provider.profileImage}
          alt={provider.businessName}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-plum-950/80 via-plum-950/20 to-transparent" />

        <div className="absolute left-3.5 top-3.5 flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-[11px] font-semibold text-plum-900 shadow-sm backdrop-blur">
          <span>{provider.categoryName}</span>
        </div>

        <div className="absolute right-3.5 top-3.5 flex items-center gap-1 rounded-full bg-plum-950/80 px-2.5 py-1 text-xs font-semibold text-gold-300 backdrop-blur">
          <Star className="h-3.5 w-3.5 fill-gold-400 text-gold-400" />
          <span>{provider.ratingAvg > 0 ? provider.ratingAvg.toFixed(1) : "New"}</span>
          {provider.reviewCount > 0 && (
            <span className="text-[11px] text-lavender-200">({provider.reviewCount})</span>
          )}
        </div>

        <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end gap-3">
          <img
            src={provider.profileImage}
            alt={provider.ownerName}
            className="h-12 w-12 shrink-0 rounded-xl border-2 border-white object-cover shadow-md"
          />
          <div className="min-w-0 flex-1 text-white">
            <div className="flex items-center gap-1.5">
              <h3 className="truncate font-display text-lg font-bold leading-tight">
                {provider.businessName}
              </h3>
              {provider.approvalStatus === "approved" && (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-gold-300" />
              )}
            </div>
            <p className="flex items-center gap-1 text-xs text-lavender-100/90">
              <MapPin className="h-3 w-3 text-gold-300" />
              <span>{provider.city}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <p className="line-clamp-2 text-sm leading-relaxed text-slate-600">
            {provider.description}
          </p>

          {/* Portfolio Preview Strip */}
          {previewImages.length > 0 && (
            <div className="mt-4">
              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-plum-800/70">
                Portfolio Preview
              </p>
              <div className="grid grid-cols-3 gap-2">
                {previewImages.map((img, idx) => (
                  <div
                    key={`${provider.id}-preview-${idx}`}
                    className="h-14 overflow-hidden rounded-lg border border-lavender-100 bg-lavender-50"
                  >
                    <img
                      src={img}
                      alt={`${provider.businessName} portfolio ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-lavender-100 pt-4">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Starting From
            </p>
            <p className="text-base font-bold text-plum-950">
              {formatINR(provider.startingPrice)}
            </p>
          </div>

          <Link
            href={`/providers/${provider.id}`}
            className="inline-flex items-center gap-1.5 rounded-full bg-lavender-100 px-4 py-2 text-xs font-semibold text-plum-900 transition hover:bg-plum-800 hover:text-white"
          >
            <span>View Profile</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
