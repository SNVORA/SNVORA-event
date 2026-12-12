import { NextResponse } from "next/server";
import { setSessionCookie, toSafeUser, verifyPassword } from "@/lib/auth";
import { dbFindUserByEmail } from "@/lib/db/service";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
      expectedRole?: "customer" | "provider" | "admin";
    };

    const email = body.email?.trim().toLowerCase() || "";
    const password = body.password || "";

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    const user = await dbFindUserByEmail(email);

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        { error: "Your account has been suspended. Please contact SNVORA support." },
        { status: 403 }
      );
    }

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
      message: "Signed in successfully.",
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Login failed. Please try again." },
      { status: 500 }
    );
  }
}
