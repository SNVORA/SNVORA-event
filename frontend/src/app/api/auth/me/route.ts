import { NextResponse } from "next/server";
import { getSessionPayload, setSessionCookie } from "@/lib/auth";
import { dbGetMe, dbUpdateUserAccount } from "@/lib/db/service";

export async function GET() {
  const session = await getSessionPayload();
  if (!session) {
    return NextResponse.json({ user: null, provider: null });
  }
  const me = await dbGetMe(session.userId);
  return NextResponse.json(me);
}

export async function PATCH(request: Request) {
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

    const result = await dbUpdateUserAccount(session.userId, body);
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    await setSessionCookie({
      id: result.user.id,
      role: result.user.role,
      email: result.user.email,
    });

    return NextResponse.json({
      user: result.user,
      message: "Account settings updated.",
    });
  } catch (err) {
    console.error("Update user error:", err);
    return NextResponse.json(
      { error: "Unable to update account settings." },
      { status: 500 }
    );
  }
}
