import type { MetadataRoute } from "next";

const siteUrl = (process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://snvora.vercel.app").replace(
  /\/$/,
  ""
);

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/dashboard/", "/login", "/register", "/provider/login"],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
