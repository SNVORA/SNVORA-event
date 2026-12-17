import type { Metadata } from "next";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { dbGetCategories, dbGetProviders } from "@/lib/db/service";
import { ServicesExplorer } from "@/components/ServicesExplorer";

// Cached for 60s; admin actions that change the catalog call revalidatePath.
export const revalidate = 60;

export const metadata: Metadata = {
  title: "Explore Event Services",
  description:
    "Compare caterers, decorators, photographers, makeup artists, DJs and venues across India by price, rating and availability.",
  alternates: { canonical: "/services" },
};

export default async function ExploreServicesPage() {
  const [categories, approvedProviders] = await Promise.all([
    dbGetCategories(),
    dbGetProviders({ limit: 200 }),
  ]);

  return (
    <div className="bg-lavender-50/40 pb-20">
      {/* Header */}
      <section className="bg-royal-gradient py-14 text-white">
        <div className="snvora-container">
          <div className="inline-flex items-center gap-2 rounded-full border border-gold-400/35 bg-white/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-widest text-gold-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>SNVORA Marketplace</span>
          </div>
          <h1 className="mt-3 font-display text-4xl font-bold sm:text-5xl">
            Explore All Event Services
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-lavender-100/90 sm:text-base">
            Compare portfolios, packages, ratings, and availability across India&apos;s
            most trusted celebration professionals.
          </p>

          {/* Category Quick Pills */}
          <div className="mt-7 flex flex-wrap gap-2">
            <Link
              href="/services"
              className="rounded-full border border-gold-400/50 bg-gold-400 px-4 py-1.5 text-xs font-semibold text-plum-950"
            >
              All Categories
            </Link>
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/services/${cat.slug}`}
                className="rounded-full border border-white/25 bg-white/10 px-4 py-1.5 text-xs font-medium text-white transition hover:bg-white/20"
              >
                {cat.name}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <div className="snvora-container mt-10">
        <ServicesExplorer
          initialProviders={approvedProviders}
          categories={categories}
        />
      </div>
    </div>
  );
}
