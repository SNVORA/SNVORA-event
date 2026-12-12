import { notFound } from "next/navigation";
import { dbGetProviderWithReviews } from "@/lib/db/service";
import { ProviderProfileClient } from "@/components/ProviderProfileClient";

export const dynamic = "force-dynamic";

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
