import { NextResponse } from "next/server";
import { setSessionCookie, toSafeUser } from "@/lib/auth";
import { dbAuthenticateUser } from "@/lib/db/service";
import { getRequestId, logApiError } from "@/lib/logger";
import {
  getClientIp,
  isValidEmail,
  rateLimitOrResponse,
  verifySameOrigin,
} from "@/lib/rate-limit";

export async function POST(request: Request) {
  const requestId = getRequestId(request);
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
      expectedRole?: "customer" | "provider" | "admin";
    };

    const email = body.email?.trim().toLowerCase() || "";
    const password = body.password || "";

    if (!email || !isValidEmail(email) || !password || password.length > 128) {
      return NextResponse.json(
        { error: "Valid email and password are required." },
        { status: 400 }
      );
    }

    const ip = getClientIp(request);
    const blocked =
      (await rateLimitOrResponse(
        `login:ip:${ip}`,
        20,
        10 * 60 * 1000,
        "Too many login attempts. Please wait a few minutes and try again."
      )) ||
      (await rateLimitOrResponse(
        `login:email:${ip}:${email}`,
        10,
        10 * 60 * 1000,
        "Too many login attempts. Please wait a few minutes and try again."
      ));
    if (blocked) return blocked;

    const auth = await dbAuthenticateUser(email, password);
    if (!auth.ok) {
      if (auth.reason === "suspended") {
        return NextResponse.json(
          { error: "Your account has been suspended. Please contact SNVORA support." },
          { status: 403 }
        );
      }
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const user = auth.user;

    if (body.expectedRole && user.role !== body.expectedRole) {
      return NextResponse.json(
        {
          error: `This portal is for ${body.expectedRole} accounts. Please sign in with a ${body.expectedRole} account.`,
        },
        { status: 403 }
      );
    }

    await setSessionCookie(user);

    return NextResponse.json({
      user: toSafeUser(user),
      message: user.emailVerified
        ? "Signed in successfully."
        : "Signed in! Please verify your email address before booking, reviewing, or paying.",
    });
  } catch (err) {
    logApiError("/api/auth/login", err, { requestId });
    return NextResponse.json(
      { error: "Login failed. Please try again." },
      { status: 500 }
    );
  }
}
