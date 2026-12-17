import { NextResponse } from "next/server";
import { dbGetCategories, dbGetProviders } from "@/lib/db/service";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() || "";
  const category = searchParams.get("category")?.trim() || "";
  const city = searchParams.get("city")?.trim() || "";
  const maxPrice = Number(searchParams.get("maxPrice") || 0);
  const minRating = Number(searchParams.get("minRating") || 0);
  const availableOnly = searchParams.get("availableOnly") === "true";
  const limit = Number(searchParams.get("limit") || 60);
  const offset = Number(searchParams.get("offset") || 0);

  const [providers, categories] = await Promise.all([
    dbGetProviders({
      q,
      category,
      city,
      maxPrice,
      minRating,
      availableOnly,
      limit: Number.isFinite(limit) ? limit : 60,
      offset: Number.isFinite(offset) ? offset : 0,
    }),
    dbGetCategories(),
  ]);

  return NextResponse.json(
    { providers, categories },
    {
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    }
  );
}
