import { NextResponse } from "next/server";
import { getSessionPayload, setSessionCookie } from "@/lib/auth";
import { dbConsumeEmailVerificationToken, dbFindUserByEmail } from "@/lib/db/service";
import { getRequestId, logApiError } from "@/lib/logger";
import { getClientIp, rateLimitOrResponse, verifySameOrigin } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const requestId = getRequestId(request);
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip = getClientIp(request);
  const blocked = await rateLimitOrResponse(
    `verify-email:ip:${ip}`,
    15,
    15 * 60 * 1000,
    "Too many verification attempts. Please wait a few minutes."
  );
  if (blocked) return blocked;

  try {
    const body = (await request.json()) as { token?: string };
    const token = typeof body.token === "string" ? body.token.trim() : "";
    if (!token || token.length < 16) {
      return NextResponse.json(
        { error: "Invalid verification token." },
        { status: 400 }
      );
    }

    const result = await dbConsumeEmailVerificationToken(token);
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    const session = await getSessionPayload();
    if (session && session.email.toLowerCase() === result.email.toLowerCase()) {
      const updatedUser = await dbFindUserByEmail(result.email);
      if (updatedUser) {
        await setSessionCookie(updatedUser);
      }
    }

    return NextResponse.json({
      verified: true,
      message: "Your email is verified! You can now book services, post reviews, and pay online.",
    });
  } catch (err) {
    logApiError("/api/auth/verify-email", err, { requestId });
    return NextResponse.json(
      { error: "Unable to verify email." },
      { status: 500 }
    );
  }
}
