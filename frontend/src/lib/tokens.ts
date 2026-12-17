import crypto from "node:crypto";

export type AuthTokenPurpose = "password_reset" | "email_verify";

export const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000; // 30 minutes
export const EMAIL_VERIFY_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface StoredTokenRecord {
  tokenHash: string;
  purpose: AuthTokenPurpose;
  expiresAt: string;
  usedAt?: string | null;
}

export function generateRawAuthToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashAuthToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken.trim()).digest("hex");
}

export function constantTimeTokenHashEquals(aHex: string, bHex: string): boolean {
  if (!aHex || !bHex || aHex.length !== bHex.length) return false;
  const a = Buffer.from(aHex, "hex");
  const b = Buffer.from(bHex, "hex");
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

export function computeTokenExpiry(
  purpose: AuthTokenPurpose,
  nowMs = Date.now()
): string {
  const ttl =
    purpose === "password_reset" ? PASSWORD_RESET_TTL_MS : EMAIL_VERIFY_TTL_MS;
  return new Date(nowMs + ttl).toISOString();
}

export function isStoredTokenValid(
  record: StoredTokenRecord | null | undefined,
  rawToken: string,
  expectedPurpose: AuthTokenPurpose,
  nowMs = Date.now()
): { valid: true } | { valid: false; reason: "missing" | "mismatch" | "used" | "expired" } {
  if (!record || !rawToken || rawToken.trim().length < 16) {
    return { valid: false, reason: "missing" };
  }
  if (record.purpose !== expectedPurpose) {
    return { valid: false, reason: "mismatch" };
  }
  const incomingHash = hashAuthToken(rawToken);
  if (!constantTimeTokenHashEquals(incomingHash, record.tokenHash)) {
    return { valid: false, reason: "mismatch" };
  }
  if (record.usedAt) {
    return { valid: false, reason: "used" };
  }
  const expiresMs = Date.parse(record.expiresAt);
  if (!Number.isFinite(expiresMs) || expiresMs <= nowMs) {
    return { valid: false, reason: "expired" };
  }
  return { valid: true };
}
