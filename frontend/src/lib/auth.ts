import crypto from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { getSupabaseAdmin } from "@/lib/db/supabase-client";
import { readDatabase } from "@/lib/db/store";
import { SafeUser, UserRecord, UserRole } from "@/types";

const scryptAsync = promisify(crypto.scrypt);

const SESSION_COOKIE_NAME = "snvora_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 3; // 3 days
const DEV_FALLBACK_SECRET = "snvora-local-dev-secret-change-in-production-32chars";
const DUMMY_PASSWORD_HASH =
  "00000000000000000000000000000000:" + "0".repeat(128);

function getSessionSecret(): string {
  const configured = process.env.SNVORA_SESSION_SECRET?.trim();
  if (configured && configured.length >= 32 && configured !== DEV_FALLBACK_SECRET) {
    return configured;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "SNVORA_SESSION_SECRET must be configured with at least 32 characters in production."
    );
  }
  return configured || DEV_FALLBACK_SECRET;
}

export function sanitizeRedirectPath(
  candidate?: string | null,
  fallback = "/dashboard/customer"
): string {
  if (!candidate) return fallback;
  const trimmed = candidate.trim();
  if (/^\/(?!\/)[^\\]*$/.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

export function isValidImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 1000) return false;
  if (
    trimmed.startsWith("/api/uploads/") ||
    trimmed.startsWith("/uploads/") ||
    trimmed.startsWith("/images/")
  ) {
    return !trimmed.includes("..");
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password.slice(0, 128), salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export async function hashPasswordAsync(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = (await scryptAsync(password.slice(0, 128), salt, 64)) as Buffer;
  return `${salt}:${derived.toString("hex")}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!password || password.length > 128) return false;
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export async function verifyPasswordAsync(
  password: string,
  storedHash: string
): Promise<boolean> {
  if (!password || password.length > 128) return false;
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export async function runDummyPasswordCheck(password: string): Promise<void> {
  await verifyPasswordAsync(password.slice(0, 128), DUMMY_PASSWORD_HASH).catch(() => {});
}

export interface SessionPayload {
  userId: string;
  authUserId?: string;
  role: UserRole;
  email: string;
  tokenVersion: number;
  emailVerified: boolean;
  exp: number;
}

export function signSessionToken(
  payload: Omit<SessionPayload, "exp" | "emailVerified"> & { emailVerified?: boolean }
): string {
  const fullPayload: SessionPayload = {
    userId: payload.userId,
    authUserId: payload.authUserId,
    role: payload.role,
    email: payload.email,
    tokenVersion: payload.tokenVersion ?? 1,
    emailVerified: Boolean(payload.emailVerified),
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionPayload;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function setSessionCookie(
  user: Pick<UserRecord, "id" | "role" | "email"> & {
    authUserId?: string;
    tokenVersion?: number;
    emailVerified?: boolean;
  }
): Promise<void> {
  const token = signSessionToken({
    userId: user.id,
    authUserId: user.authUserId,
    role: user.role,
    email: user.email,
    tokenVersion: user.tokenVersion ?? 1,
    emailVerified: Boolean(user.emailVerified),
  });
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

/**
 * Verifies the HMAC session cookie AND validates active status, role,
 * token_version (session revocation on reset), and email verification in DB.
 */
export async function getSessionPayload(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const parsed = verifySessionToken(token);
  if (!parsed) return null;

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from("users")
      .select("id, auth_user_id, role, email, is_active, email_verified_at, token_version")
      .eq("id", parsed.userId)
      .maybeSingle();

    const dbVersion = Number(data?.token_version ?? 1);
    const cookieVersion = Number(parsed.tokenVersion ?? 1);
    if (
      error ||
      !data ||
      !data.is_active ||
      data.role !== parsed.role ||
      dbVersion !== cookieVersion
    ) {
      return null;
    }
    return {
      userId: String(data.id),
      authUserId: data.auth_user_id ? String(data.auth_user_id) : undefined,
      role: data.role as UserRole,
      email: String(data.email),
      tokenVersion: dbVersion,
      emailVerified: Boolean(data.email_verified_at),
      exp: parsed.exp,
    };
  }

  if (process.env.NODE_ENV === "production") {
    return null;
  }

  const db = readDatabase();
  const user = db.users.find((u) => u.id === parsed.userId);
  const dbVersion = Number(user?.tokenVersion ?? 1);
  const cookieVersion = Number(parsed.tokenVersion ?? 1);
  if (!user || !user.isActive || user.role !== parsed.role || dbVersion !== cookieVersion) {
    return null;
  }
  return {
    userId: user.id,
    authUserId: user.authUserId,
    role: user.role,
    email: user.email,
    tokenVersion: dbVersion,
    emailVerified: Boolean(user.emailVerified ?? true),
    exp: parsed.exp,
  };
}

export function toSafeUser(user: UserRecord): SafeUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    city: user.city,
    avatarUrl: user.avatarUrl,
    isActive: user.isActive,
    emailVerified: Boolean(user.emailVerified),
    createdAt: user.createdAt,
  };
}
