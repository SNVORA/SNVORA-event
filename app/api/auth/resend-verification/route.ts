import { NextResponse } from "next/server";
import { getSessionPayload } from "@/lib/auth";
import { dbFindUserByEmail, dbIssueAuthToken } from "@/lib/db/service";
import { sendVerificationEmail } from "@/lib/email";
import { getRequestId, logApiError } from "@/lib/logger";
import {
  getClientIp,
  isValidEmail,
  rateLimitOrResponse,
  verifySameOrigin,
} from "@/lib/rate-limit";

const GENERIC_RESEND_MSG =
  "If an unverified account matches that email address, a fresh verification link has been sent.";

export async function POST(request: Request) {
  const requestId = getRequestId(request);
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  let session: Awaited<ReturnType<typeof getSessionPayload>> = null;
  try {
    session = await getSessionPayload();
    let email = session?.email?.toLowerCase() || "";

    if (!email) {
      const body = (await request.json().catch(() => ({}))) as { email?: string };
      email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    }

    if (!email || !isValidEmail(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const ip = getClientIp(request);
    const blocked =
      (await rateLimitOrResponse(
        `resend-verify:ip:${ip}`,
        5,
        15 * 60 * 1000,
        "Please wait a few minutes before requesting another verification email."
      )) ||
      (await rateLimitOrResponse(
        `resend-verify:email:${ip}:${email}`,
        3,
        15 * 60 * 1000,
        "Please wait a few minutes before requesting another verification email."
      ));
    if (blocked) return blocked;

    const user = await dbFindUserByEmail(email);
    if (user && user.isActive && !user.emailVerified) {
      const rawToken = await dbIssueAuthToken(user.id, "email_verify");
      if (rawToken) {
        await sendVerificationEmail(user.email, user.fullName, rawToken);
      }
    }

    return NextResponse.json({ message: GENERIC_RESEND_MSG });
  } catch (err) {
    logApiError("/api/auth/resend-verification", err, {
      requestId,
      userId: session?.userId,
    });
    return NextResponse.json(
      { error: "Unable to resend verification email." },
      { status: 500 }
    );
  }
}
