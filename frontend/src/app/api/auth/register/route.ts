import { NextResponse } from "next/server";
import { setSessionCookie, toSafeUser } from "@/lib/auth";
import { dbRegisterUser } from "@/lib/db/service";

export async function POST(request: Request) {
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

    if (!fullName || !email || !phone || password.length < 6) {
      return NextResponse.json(
        {
          error:
            "Please provide full name, valid email, mobile number, and a password of at least 6 characters.",
        },
        { status: 400 }
      );
    }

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
      city,
      businessName: body.businessName,
      address: body.address,
      categorySlug: body.categorySlug,
      description: body.description,
      yearsExperience: body.yearsExperience,
      startingPrice: body.startingPrice,
      portfolioImages: body.portfolioImages,
      profileImage: body.profileImage,
      availableServices: body.availableServices,
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    await setSessionCookie(result.user);

    return NextResponse.json(
      {
        user: toSafeUser(result.user),
        message:
          role === "provider"
            ? "Provider account created! Your profile is pending admin verification."
            : "Welcome to SNVORA! Your customer account is ready.",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json(
      { error: "Unable to complete registration. Please try again." },
      { status: 500 }
    );
  }
}
