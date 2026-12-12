import { NextResponse } from "next/server";
import {
  runDummyPasswordCheck,
  setSessionCookie,
  toSafeUser,
  verifyPasswordAsync,
} from "@/lib/auth";
import { dbFindUserByEmail } from "@/lib/db/service";
import {
  checkRateLimit,
  getClientIp,
  isValidEmail,
  verifySameOrigin,
} from "@/lib/rate-limit";

export async function POST(request: Request) {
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
    const ipLimit = checkRateLimit(`login:ip:${ip}`, 20, 10 * 60 * 1000);
    const emailLimit = checkRateLimit(`login:email:${email}`, 10, 10 * 60 * 1000);
    if (!ipLimit.allowed || !emailLimit.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait a few minutes and try again." },
        { status: 429 }
      );
    }

    const user = await dbFindUserByEmail(email);

    if (!user) {
      await runDummyPasswordCheck(password);
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const valid = await verifyPasswordAsync(password, user.passwordHash);
    if (!valid) {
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
