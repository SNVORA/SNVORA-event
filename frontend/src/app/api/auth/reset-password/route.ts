import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth";
import { dbConsumePasswordResetToken } from "@/lib/db/service";
import { getRequestId, logApiError } from "@/lib/logger";
import { getClientIp, rateLimitOrResponse, verifySameOrigin } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const requestId = getRequestId(request);
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip = getClientIp(request);
  const blocked = await rateLimitOrResponse(
    `reset:ip:${ip}`,
    10,
    15 * 60 * 1000,
    "Too many reset attempts. Please try again in a few minutes."
  );
  if (blocked) return blocked;

  try {
    const body = (await request.json()) as {
      token?: string;
      newPassword?: string;
    };

    const token = typeof body.token === "string" ? body.token.trim() : "";
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";

    if (!token || token.length < 16) {
      return NextResponse.json(
        { error: "Missing or invalid reset token." },
        { status: 400 }
      );
    }

    if (newPassword.length < 8 || newPassword.length > 128) {
      return NextResponse.json(
        { error: "New password must be between 8 and 128 characters." },
        { status: 400 }
      );
    }

    const result = await dbConsumePasswordResetToken(token, newPassword);
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    await clearSessionCookie();
    return NextResponse.json({
      message: "Password updated and all previous sessions signed out. Please log in with your new password.",
    });
  } catch (err) {
    logApiError("/api/auth/reset-password", err, { requestId });
    return NextResponse.json(
      { error: "Unable to reset password." },
      { status: 500 }
    );
  }
}
