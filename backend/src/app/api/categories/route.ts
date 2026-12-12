import { NextResponse } from "next/server";
import { dbGetCategories } from "@/lib/db/service";

export async function GET() {
  const categories = await dbGetCategories();
  return NextResponse.json({ categories });
}
