import { NextResponse } from "next/server";
import { getSessionPayload } from "@/lib/auth";
import {
  dbGetProviderWithReviews,
  dbUpdateProviderProfile,
} from "@/lib/db/service";
import { ProviderServicePackage } from "@/types";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { provider, reviews } = await dbGetProviderWithReviews(id);

  if (!provider) {
    return NextResponse.json({ error: "Provider not found." }, { status: 404 });
  }

  const session = await getSessionPayload();
  const isOwnerOrAdmin =
    session &&
    (session.role === "admin" || session.userId === provider.userId);

  if (provider.approvalStatus !== "approved" && !isOwnerOrAdmin) {
    return NextResponse.json({ error: "Provider not found." }, { status: 404 });
  }

  return NextResponse.json({ provider, reviews });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionPayload();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const body = (await request.json()) as {
      businessName?: string;
      city?: string;
      address?: string;
      description?: string;
      yearsExperience?: number;
      startingPrice?: number;
      isAvailable?: boolean;
      profileImage?: string;
      coverImage?: string;
      portfolioImages?: string[];
      availableServices?: ProviderServicePackage[];
    };

    const result = await dbUpdateProviderProfile(
      id,
      { userId: session.userId, role: session.role },
      body
    );

    if ("error" in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json({
      provider: result.provider,
      message: "Provider profile updated.",
    });
  } catch (err) {
    console.error("Provider update error:", err);
    return NextResponse.json(
      { error: "Unable to update provider profile." },
      { status: 500 }
    );
  }
}
