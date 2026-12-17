import { NextResponse } from "next/server";
import { getSessionPayload, setSessionCookie, toSafeUser } from "@/lib/auth";
import { dbGetMe, dbUpdateUserAccount } from "@/lib/db/service";
import { getRequestId, logApiError } from "@/lib/logger";
import { isValidEmail, isValidIndianPhone, verifySameOrigin } from "@/lib/rate-limit";

export async function GET() {
  const session = await getSessionPayload();
  if (!session) {
    return NextResponse.json({ user: null, provider: null });
  }
  const me = await dbGetMe(session.userId);
  return NextResponse.json(me);
}

export async function PATCH(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const requestId = getRequestId(request);
  const session = await getSessionPayload();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      fullName?: string;
      email?: string;
      phone?: string;
      city?: string;
      currentPassword?: string;
      newPassword?: string;
    };

    if (body.email !== undefined && !isValidEmail(body.email)) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }
    if (body.phone !== undefined && body.phone.trim() && !isValidIndianPhone(body.phone)) {
      return NextResponse.json(
        { error: "Please enter a valid 10-digit Indian mobile number." },
        { status: 400 }
      );
    }

    const result = await dbUpdateUserAccount(session.userId, {
      fullName: typeof body.fullName === "string" ? body.fullName.slice(0, 100) : undefined,
      email: typeof body.email === "string" ? body.email : undefined,
      phone: typeof body.phone === "string" ? body.phone : undefined,
      city: typeof body.city === "string" ? body.city.slice(0, 80) : undefined,
      currentPassword: body.currentPassword,
      newPassword: body.newPassword,
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    await setSessionCookie(result.user);

    return NextResponse.json({
      user: toSafeUser(result.user),
      message: "Account settings updated.",
    });
  } catch (err) {
    logApiError("/api/auth/me", err, { requestId, userId: session.userId });
    return NextResponse.json(
      { error: "Unable to update account settings." },
      { status: 500 }
    );
  }
}
