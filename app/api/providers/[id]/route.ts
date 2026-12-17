import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getSessionPayload, isValidImageUrl } from "@/lib/auth";
import {
  dbGetProviderWithReviews,
  dbUpdateProviderProfile,
} from "@/lib/db/service";
import { getRequestId, logApiError } from "@/lib/logger";
import { verifySameOrigin } from "@/lib/rate-limit";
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
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const requestId = getRequestId(request);
  const session = await getSessionPayload();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const raw = (await request.json()) as Record<string, unknown>;

    const body: {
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
    } = {};

    if (typeof raw.businessName === "string" && raw.businessName.trim()) {
      body.businessName = raw.businessName.trim().slice(0, 120);
    }
    if (typeof raw.city === "string" && raw.city.trim()) {
      body.city = raw.city.trim().slice(0, 80);
    }
    if (typeof raw.address === "string" && raw.address.trim()) {
      body.address = raw.address.trim().slice(0, 300);
    }
    if (typeof raw.description === "string" && raw.description.trim()) {
      body.description = raw.description.trim().slice(0, 2000);
    }
    if (typeof raw.yearsExperience === "number" && Number.isFinite(raw.yearsExperience)) {
      body.yearsExperience = Math.max(0, Math.min(80, Math.round(raw.yearsExperience)));
    }
    if (typeof raw.startingPrice === "number" && Number.isFinite(raw.startingPrice)) {
      body.startingPrice = Math.max(0, Math.min(100_000_000, Math.round(raw.startingPrice)));
    }
    if (typeof raw.isAvailable === "boolean") {
      body.isAvailable = raw.isAvailable;
    }
    if (typeof raw.profileImage === "string" && isValidImageUrl(raw.profileImage)) {
      body.profileImage = raw.profileImage.trim();
    }
    if (typeof raw.coverImage === "string" && isValidImageUrl(raw.coverImage)) {
      body.coverImage = raw.coverImage.trim();
    }
    if (Array.isArray(raw.portfolioImages)) {
      body.portfolioImages = raw.portfolioImages
        .filter((u): u is string => typeof u === "string" && isValidImageUrl(u))
        .slice(0, 20);
    }
    if (Array.isArray(raw.availableServices)) {
      body.availableServices = raw.availableServices
        .filter(
          (s): s is ProviderServicePackage =>
            Boolean(s) &&
            typeof s === "object" &&
            typeof (s as ProviderServicePackage).title === "string" &&
            (s as ProviderServicePackage).title.trim().length > 0 &&
            typeof (s as ProviderServicePackage).description === "string"
        )
        .slice(0, 20)
        .map((s) => ({
          id: typeof s.id === "string" && s.id.trim() ? s.id.trim().slice(0, 60) : "",
          title: s.title.trim().slice(0, 120),
          description: s.description.trim().slice(0, 500),
          price: Math.max(0, Math.min(100_000_000, Number(s.price) || 0)),
          unit: typeof s.unit === "string" && s.unit.trim() ? s.unit.trim().slice(0, 40) : "per event",
        }));
    }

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

    revalidatePath("/", "layout");
    return NextResponse.json({
      provider: result.provider,
      message: "Provider profile updated.",
    });
  } catch (err) {
    logApiError("/api/providers/[id]", err, { requestId, userId: session.userId });
    return NextResponse.json(
      { error: "Unable to update provider profile." },
      { status: 500 }
    );
  }
}
