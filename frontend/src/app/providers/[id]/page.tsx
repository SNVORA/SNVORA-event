import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { dbGetProviderWithReviews } from "@/lib/db/service";
import { ProviderProfileClient } from "@/components/ProviderProfileClient";

// Dynamic rendering so RootLayout attaches per-request CSP nonces cleanly.
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const { provider } = await dbGetProviderWithReviews(id);
  if (!provider || provider.approvalStatus !== "approved") {
    return { title: "Provider not found", robots: { index: false } };
  }
  const title = `${provider.businessName} — ${provider.categoryName} in ${provider.city}`;
  const description = provider.description.slice(0, 160);
  return {
    title,
    description,
    alternates: { canonical: `/providers/${provider.id}` },
    openGraph: {
      title,
      description,
      type: "website",
      images: provider.profileImage ? [{ url: provider.profileImage }] : undefined,
    },
  };
}

export default async function ProviderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { provider, reviews } = await dbGetProviderWithReviews(id);

  if (!provider || provider.approvalStatus !== "approved") {
    notFound();
  }

  return <ProviderProfileClient provider={provider} reviews={reviews} />;
}
