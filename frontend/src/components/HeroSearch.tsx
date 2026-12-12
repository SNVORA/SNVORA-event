"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MapPin, Search, Sparkles } from "lucide-react";
import { INDIAN_CITIES } from "@/lib/constants";
import { CategoryRecord } from "@/types";

export function HeroSearch({ categories }: { categories: CategoryRecord[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");
  const [category, setCategory] = useState("");

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (city) params.set("city", city);
    if (category) params.set("category", category);
    const qs = params.toString();
    router.push(qs ? `/services?${qs}` : "/services");
  }

  return (
    <form
      onSubmit={handleSearch}
      className="mt-8 rounded-2xl border border-white/20 bg-white/95 p-3 shadow-2xl backdrop-blur-md sm:rounded-full sm:p-2.5"
    >
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12 sm:items-center sm:gap-0">
        {/* Keyword Search */}
        <div className="flex items-center gap-2.5 px-3 py-2 sm:col-span-4 sm:border-r sm:border-lavender-200">
          <Search className="h-4 w-4 shrink-0 text-plum-700" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search photographers, caterers..."
            className="w-full bg-transparent text-base sm:text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none"
            aria-label="Search event services"
          />
        </div>

        {/* Location */}
        <div className="flex items-center gap-2.5 px-3 py-2 sm:col-span-3 sm:border-r sm:border-lavender-200">
          <MapPin className="h-4 w-4 shrink-0 text-plum-700" />
          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="w-full bg-transparent text-base sm:text-sm text-slate-800 focus:outline-none"
            aria-label="Select city"
          >
            <option value="">All India Cities</option>
            {INDIAN_CITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {/* Category */}
        <div className="flex items-center gap-2.5 px-3 py-2 sm:col-span-3">
          <Sparkles className="h-4 w-4 shrink-0 text-gold-500" />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full bg-transparent text-base sm:text-sm text-slate-800 focus:outline-none"
            aria-label="Select service category"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.slug}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        {/* Submit */}
        <div className="sm:col-span-2 sm:pl-2">
          <button
            type="submit"
            className="snvora-btn-primary w-full !rounded-full !py-3 text-sm"
          >
            Search
          </button>
        </div>
      </div>
    </form>
  );
}
