import { NextResponse } from "next/server";
import { dbFindUserByEmail, dbIssueAuthToken } from "@/lib/db/service";
import { sendPasswordResetEmail } from "@/lib/email";
import { getRequestId, logApiError } from "@/lib/logger";
import {
  getClientIp,
  isValidEmail,
  rateLimitOrResponse,
  verifySameOrigin,
} from "@/lib/rate-limit";

const GENERIC_MSG =
  "If an active account exists for that email address, we have sent a 30-minute password reset link.";

export async function POST(request: Request) {
  const requestId = getRequestId(request);
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as { email?: string };
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

    if (!email || !isValidEmail(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const ip = getClientIp(request);
    const blocked =
      (await rateLimitOrResponse(
        `forgot:ip:${ip}`,
        10,
        15 * 60 * 1000,
        "Too many password reset requests. Please try again later."
      )) ||
      (await rateLimitOrResponse(
        `forgot:email:${ip}:${email}`,
        5,
        15 * 60 * 1000,
        "Too many password reset requests for this address. Please wait a few minutes."
      ));
    if (blocked) return blocked;

    const user = await dbFindUserByEmail(email);
    if (user && user.isActive) {
      const rawToken = await dbIssueAuthToken(user.id, "password_reset");
      if (rawToken) {
        await sendPasswordResetEmail(user.email, user.fullName, rawToken);
      }
    }

    return NextResponse.json({ message: GENERIC_MSG });
  } catch (err) {
    logApiError("/api/auth/forgot-password", err, { requestId });
    return NextResponse.json(
      { error: "Unable to process password reset request." },
      { status: 500 }
    );
  }
}
