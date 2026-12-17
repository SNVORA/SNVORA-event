import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { dbGetCategories, dbGetProviders } from "@/lib/db/service";
import { ServicesExplorer } from "@/components/ServicesExplorer";

// Cached for 60s; admin actions that change the catalog call revalidatePath.
export const revalidate = 60;

// Pages are generated on first request, then cached and refreshed every 60s.
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const categories = await dbGetCategories();
  const category = categories.find((c) => c.slug === slug);
  if (!category) return { title: "Category not found", robots: { index: false } };
  const title = `${category.name} Professionals for Weddings & Events`;
  return {
    title,
    description: category.description,
    alternates: { canonical: `/services/${category.slug}` },
    openGraph: {
      title,
      description: category.description,
      images: [{ url: category.imageUrl }],
    },
  };
}

export default async function CategoryDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [categories, approvedProviders] = await Promise.all([
    dbGetCategories(),
    dbGetProviders({ category: slug, limit: 200 }),
  ]);
  const category = categories.find((c) => c.slug === slug);

  if (!category) {
    notFound();
  }

  return (
    <div className="bg-lavender-50/40 pb-20">
      {/* Category Hero */}
      <section className="relative overflow-hidden bg-plum-950 py-16 text-white">
        <img
          src={category.imageUrl}
          alt={category.name}
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-plum-950/95 via-plum-950/80 to-plum-900/60" />

        <div className="snvora-container relative z-10">
          <Link
            href="/services"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gold-300 hover:text-gold-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>All Service Categories</span>
          </Link>
          <h1 className="mt-3 font-display text-4xl font-bold sm:text-5xl">
            {category.name} Professionals
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-lavender-100/90 sm:text-base">
            {category.description}
          </p>
        </div>
      </section>

      <div className="snvora-container mt-10">
        <ServicesExplorer
          initialProviders={approvedProviders}
          categories={categories}
          lockedCategorySlug={category.slug}
        />
      </div>
    </div>
  );
}
