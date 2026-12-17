interface Bucket {
  count: number;
  resetAt: number;
}

// Local fallback only. On Vercel every serverless instance has its own copy of this
// map, so it is NOT a real limiter in production. Set UPSTASH_REDIS_REST_URL and
// UPSTASH_REDIS_REST_TOKEN to get a limiter shared by all instances.
const buckets = new Map<string, Bucket>();
let warnedAboutMemoryFallback = false;

export function getClientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

interface RateLimitResult {
  allowed: boolean;
  retryAfterSec: number;
}

function checkMemoryRateLimit(
  key: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();

  // Keep the map from growing forever on long-lived instances.
  if (buckets.size > 5000) {
    for (const [k, b] of buckets) {
      if (b.resetAt <= now) buckets.delete(k);
    }
  }

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

async function checkUpstashRateLimit(
  key: string,
  limit: number,
  windowMs: number
): Promise<RateLimitResult | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;

  const redisKey = `snvora:rl:${key}`;
  try {
    const res = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["PEXPIRE", redisKey, String(windowMs), "NX"],
        ["PTTL", redisKey],
      ]),
      cache: "no-store",
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) throw new Error(`Upstash responded ${res.status}`);

    const out = (await res.json()) as Array<{ result?: number; error?: string }>;
    const count = Number(out?.[0]?.result);
    const pttl = Number(out?.[2]?.result);
    if (!Number.isFinite(count)) throw new Error("Unexpected Upstash response");

    if (count > limit) {
      const ttlMs = Number.isFinite(pttl) && pttl > 0 ? pttl : windowMs;
      return { allowed: false, retryAfterSec: Math.max(1, Math.ceil(ttlMs / 1000)) };
    }
    return { allowed: true, retryAfterSec: 0 };
  } catch (err) {
    console.error("Upstash rate limit error, using in-memory fallback:", err);
    return null;
  }
}

export async function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): Promise<RateLimitResult> {
  const shared = await checkUpstashRateLimit(key, limit, windowMs);
  if (shared) return shared;

  if (
    process.env.NODE_ENV === "production" &&
    !process.env.UPSTASH_REDIS_REST_URL &&
    !warnedAboutMemoryFallback
  ) {
    warnedAboutMemoryFallback = true;
    console.warn(
      "Rate limiting is using per-instance memory. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN for real limits on Vercel."
    );
  }
  return checkMemoryRateLimit(key, limit, windowMs);
}

/**
 * Returns a ready-made 429 response when the limit is exceeded, otherwise null.
 * Usage: const blocked = await rateLimitOrResponse("bookings:usr:" + id, 20, 60 * 60 * 1000); if (blocked) return blocked;
 */
export async function rateLimitOrResponse(
  key: string,
  limit: number,
  windowMs: number,
  message = "Too many requests. Please slow down and try again shortly."
): Promise<Response | null> {
  const result = await checkRateLimit(key, limit, windowMs);
  if (result.allowed) return null;
  return Response.json(
    { error: message },
    { status: 429, headers: { "Retry-After": String(result.retryAfterSec) } }
  );
}

function hostOf(value: string | null): string | null {
  if (!value) return null;
  try {
    return new URL(value).host;
  } catch {
    return null;
  }
}

/**
 * CSRF guard for cookie-authenticated, state-changing routes.
 * Browsers always send Origin on cross-origin and on same-origin non-GET fetches,
 * so a request with no usable origin signal is rejected instead of trusted.
 */
export function verifySameOrigin(request: Request): boolean {
  const allowedHosts = new Set<string>();
  const reqHost = request.headers.get("host");
  if (reqHost) allowedHosts.add(reqHost);
  const configuredHost = hostOf(process.env.NEXT_PUBLIC_APP_URL?.trim() || null);
  if (configuredHost) allowedHosts.add(configuredHost);

  const originHost = hostOf(request.headers.get("origin"));
  if (originHost) return allowedHosts.has(originHost);

  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite) return fetchSite === "same-origin";

  const refererHost = hostOf(request.headers.get("referer"));
  if (refererHost) return allowedHosts.has(refererHost);

  return false;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidIndianPhone(phone: string): boolean {
  const cleaned = phone.replace(/[\s-]/g, "");
  return /^(\+91)?[6-9]\d{9}$/.test(cleaned);
}
