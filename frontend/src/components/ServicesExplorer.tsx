"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Filter, MapPin, Search, SlidersHorizontal, Star, X } from "lucide-react";
import { CategoryRecord, ProviderRecord } from "@/types";
import { INDIAN_CITIES } from "@/lib/constants";
import { ProviderCard } from "./ProviderCard";
import { formatINR } from "@/lib/commission";

interface Props {
  initialProviders: ProviderRecord[];
  categories: CategoryRecord[];
  lockedCategorySlug?: string;
  initialQuery?: string;
  initialCity?: string;
  initialCategory?: string;
}

export function ServicesExplorer({
  initialProviders,
  categories,
  lockedCategorySlug,
  initialQuery = "",
  initialCity = "",
  initialCategory = "",
}: Props) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [city, setCity] = useState(initialCity);
  const [category, setCategory] = useState(lockedCategorySlug || initialCategory);
  const [maxPrice, setMaxPrice] = useState<number>(0);
  const [minRating, setMinRating] = useState<number>(0);
  const [availableOnly, setAvailableOnly] = useState(false);

  useEffect(() => {
    if (lockedCategorySlug) setCategory(lockedCategorySlug);
  }, [lockedCategorySlug]);

  // The /services page is cached and served statically, so it cannot read searchParams
  // on the server. Apply ?q=, ?city= and ?category= from the URL after hydration instead.
  useEffect(() => {
    if (initialQuery || initialCity || initialCategory) return;
    const params = new URLSearchParams(window.location.search);
    const q = params.get("q");
    const c = params.get("city");
    const cat = params.get("category");
    if (q) setQuery(q.slice(0, 80));
    if (c) setCity(c.slice(0, 80));
    if (cat && !lockedCategorySlug) setCategory(cat.slice(0, 80));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredProviders = useMemo(() => {
    return initialProviders.filter((p) => {
      if (category && p.categorySlug !== category) return false;
      if (city && p.city.toLowerCase() !== city.toLowerCase()) return false;
      if (maxPrice > 0 && p.startingPrice > maxPrice) return false;
      if (minRating > 0 && p.ratingAvg < minRating) return false;
      if (availableOnly && !p.isAvailable) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        const hay = `${p.businessName} ${p.categoryName} ${p.city} ${p.description} ${p.ownerName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [initialProviders, category, city, maxPrice, minRating, availableOnly, query]);

  function resetFilters() {
    setQuery("");
    setCity("");
    if (!lockedCategorySlug) setCategory("");
    setMaxPrice(0);
    setMinRating(0);
    setAvailableOnly(false);
    if (!lockedCategorySlug) {
      router.replace("/services");
    }
  }

  return (
    <div className="space-y-8">
      {/* Filter Bar */}
      <div className="rounded-2xl border border-lavender-200 bg-white p-5 shadow-card">
        <div className="flex items-center justify-between gap-4 border-b border-lavender-100 pb-4">
          <div className="flex items-center gap-2 text-plum-950">
            <SlidersHorizontal className="h-4 w-4 text-plum-700" />
            <h2 className="text-sm font-bold uppercase tracking-wider">
              Search &amp; Filter Professionals
            </h2>
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1 text-xs font-semibold text-plum-700 hover:text-plum-950"
          >
            <X className="h-3.5 w-3.5" />
            <span>Reset All</span>
          </button>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {/* Keyword */}
          <div>
            <label className="snvora-label">Keyword</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Name, style, specialty..."
                className="snvora-input pl-9"
              />
            </div>
          </div>

          {/* City */}
          <div>
            <label className="snvora-label">Location</label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="snvora-input pl-9"
              >
                <option value="">All India Cities</option>
                {INDIAN_CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Category */}
          {!lockedCategorySlug && (
            <div>
              <label className="snvora-label">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="snvora-input"
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.slug}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Budget Filter */}
          <div>
            <label className="snvora-label">Max Starting Price</label>
            <select
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="snvora-input"
            >
              <option value={0}>Any Budget</option>
              <option value={25000}>Up to {formatINR(25000)}</option>
              <option value={50000}>Up to {formatINR(50000)}</option>
              <option value={100000}>Up to {formatINR(100000)}</option>
              <option value={200000}>Up to {formatINR(200000)}</option>
            </select>
          </div>

          {/* Min Rating */}
          <div>
            <label className="snvora-label">Minimum Rating</label>
            <select
              value={minRating}
              onChange={(e) => setMinRating(Number(e.target.value))}
              className="snvora-input"
            >
              <option value={0}>All Ratings</option>
              <option value={4.5}>4.5★ &amp; above</option>
              <option value={4.8}>4.8★ &amp; above</option>
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-lavender-100 pt-4">
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(e) => setAvailableOnly(e.target.checked)}
              className="h-4 w-4 rounded border-lavender-300 text-plum-800 focus:ring-plum-700"
            />
            <span>Show only currently available providers</span>
          </label>

          <p className="text-xs font-medium text-slate-500">
            Showing <span className="font-bold text-plum-900">{filteredProviders.length}</span>{" "}
            verified professional{filteredProviders.length === 1 ? "" : "s"}
          </p>
        </div>
      </div>

      {/* Results */}
      {filteredProviders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-lavender-300 bg-lavender-50/50 p-12 text-center">
          <Filter className="mx-auto h-10 w-10 text-plum-700/60" />
          <h3 className="mt-4 font-display text-2xl font-bold text-plum-950">
            No matching providers found
          </h3>
          <p className="mt-2 text-sm text-slate-600">
            Try clearing one of your filters or searching across all Indian cities.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="snvora-btn-primary mt-6"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredProviders.map((provider) => (
            <ProviderCard key={provider.id} provider={provider} />
          ))}
        </div>
      )}
    </div>
  );
}
