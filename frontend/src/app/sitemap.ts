import type { MetadataRoute } from "next";
import { dbGetSitemapEntries } from "@/lib/db/service";

export const revalidate = 3600;

const siteUrl = (process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://snvora.vercel.app").replace(
  /\/$/,
  ""
);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticPaths = [
    "",
    "/services",
    "/become-a-provider",
    "/about",
    "/faq",
    "/contact",
    "/terms",
    "/privacy",
  ];

  let categorySlugs: string[] = [];
  let providers: { id: string; updatedAt: string }[] = [];
  try {
    ({ categorySlugs, providers } = await dbGetSitemapEntries());
  } catch (err) {
    console.error("Sitemap data error:", err);
  }

  return [
    ...staticPaths.map((path) => ({
      url: `${siteUrl}${path}`,
      lastModified: now,
      changeFrequency: path === "" ? ("daily" as const) : ("weekly" as const),
      priority: path === "" ? 1 : 0.7,
    })),
    ...categorySlugs.map((slug) => ({
      url: `${siteUrl}/services/${slug}`,
      lastModified: now,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
    ...providers.map((p) => ({
      url: `${siteUrl}/providers/${p.id}`,
      lastModified: new Date(p.updatedAt),
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
  ];
}
