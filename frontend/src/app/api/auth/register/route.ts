import { NextResponse } from "next/server";
import { isValidImageUrl } from "@/lib/auth";
import { dbIssueAuthToken, dbRegisterUser } from "@/lib/db/service";
import { sendAlreadyRegisteredEmail, sendVerificationEmail } from "@/lib/email";
import { getRequestId, logApiError } from "@/lib/logger";
import {
  getClientIp,
  isValidEmail,
  isValidIndianPhone,
  rateLimitOrResponse,
  verifySameOrigin,
} from "@/lib/rate-limit";

const GENERIC_REGISTER_RESPONSE = {
  requiresVerification: true,
  message:
    "Please check your email inbox for next steps to verify your address and sign in to SNVORA.",
};

export async function POST(request: Request) {
  const requestId = getRequestId(request);
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip = getClientIp(request);
  const blocked = await rateLimitOrResponse(
    `register:ip:${ip}`,
    10,
    15 * 60 * 1000,
    "Too many registration attempts. Please try again shortly."
  );
  if (blocked) return blocked;

  try {
    const body = (await request.json()) as {
      role?: "customer" | "provider";
      fullName?: string;
      email?: string;
      phone?: string;
      password?: string;
      city?: string;
      businessName?: string;
      address?: string;
      categorySlug?: string;
      description?: string;
      yearsExperience?: number;
      startingPrice?: number;
      portfolioImages?: string[];
      profileImage?: string;
      availableServices?: Array<{
        title: string;
        description: string;
        price: number;
        unit: string;
      }>;
    };

    const role = body.role === "provider" ? "provider" : "customer";
    const fullName = body.fullName?.trim() || "";
    const email = body.email?.trim().toLowerCase() || "";
    const phone = body.phone?.trim() || "";
    const password = body.password || "";
    const city = body.city?.trim() || "Mumbai";

    if (
      fullName.length < 2 ||
      fullName.length > 100 ||
      !isValidEmail(email) ||
      !isValidIndianPhone(phone) ||
      password.length < 8 ||
      password.length > 128
    ) {
      return NextResponse.json(
        {
          error:
            "Please provide your full name, valid email, 10-digit Indian mobile number, and a password of at least 8 characters.",
        },
        { status: 400 }
      );
    }

    const safePortfolio = Array.isArray(body.portfolioImages)
      ? body.portfolioImages
          .filter((u): u is string => typeof u === "string" && isValidImageUrl(u))
          .slice(0, 15)
      : undefined;

    const safeProfileImg =
      typeof body.profileImage === "string" && isValidImageUrl(body.profileImage)
        ? body.profileImage.trim()
        : undefined;

    const safeServices = Array.isArray(body.availableServices)
      ? body.availableServices
          .filter(
            (s) =>
              s &&
              typeof s.title === "string" &&
              s.title.trim().length > 0 &&
              typeof s.description === "string"
          )
          .slice(0, 20)
          .map((s) => ({
            title: s.title.trim().slice(0, 120),
            description: s.description.trim().slice(0, 500),
            price: Math.max(0, Math.min(100_000_000, Number(s.price) || 0)),
            unit: typeof s.unit === "string" ? s.unit.trim().slice(0, 40) : "per event",
          }))
      : undefined;

    if (role === "provider") {
      if (
        !body.businessName?.trim() ||
        !body.address?.trim() ||
        !body.categorySlug?.trim() ||
        !body.description?.trim()
      ) {
        return NextResponse.json(
          {
            error:
              "Provider registration requires business name, complete address, service category, and business description.",
          },
          { status: 400 }
        );
      }
    }

    const result = await dbRegisterUser({
      role,
      fullName,
      email,
      phone,
      password,
      city: city.slice(0, 80),
      businessName: body.businessName?.trim().slice(0, 120),
      address: body.address?.trim().slice(0, 300),
      categorySlug: body.categorySlug?.trim().slice(0, 80),
      description: body.description?.trim().slice(0, 2000),
      yearsExperience: body.yearsExperience,
      startingPrice: body.startingPrice,
      portfolioImages: safePortfolio,
      profileImage: safeProfileImg,
      availableServices: safeServices,
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    if (result.alreadyExists) {
      // Anti-enumeration: never return 409; send guidance email instead.
      await sendAlreadyRegisteredEmail(result.email);
      return NextResponse.json(GENERIC_REGISTER_RESPONSE, { status: 201 });
    }

    const rawToken = await dbIssueAuthToken(result.user.id, "email_verify");
    if (rawToken) {
      await sendVerificationEmail(result.user.email, result.user.fullName, rawToken);
    }

    return NextResponse.json(GENERIC_REGISTER_RESPONSE, { status: 201 });
  } catch (err) {
    logApiError("/api/auth/register", err, { requestId });
    return NextResponse.json(
      { error: "Unable to complete registration. Please try again." },
      { status: 500 }
    );
  }
}
