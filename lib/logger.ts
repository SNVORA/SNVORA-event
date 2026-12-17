import crypto from "node:crypto";
import * as Sentry from "@sentry/nextjs";

export function getRequestId(request?: Request): string {
  const hdr =
    request?.headers.get("x-vercel-id")?.trim() ||
    request?.headers.get("x-request-id")?.trim();
  return hdr || crypto.randomUUID();
}

function scrubPii(input: string): string {
  return input
    // Redact email addresses
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted-email]")
    // Redact 10+ digit phone numbers
    .replace(/(?:\+?\d[\d\s-]{8,}\d)/g, "[redacted-phone]")
    // Redact Bearer / token strings
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [redacted]")
    .slice(0, 400);
}

export function logApiError(
  route: string,
  err: unknown,
  meta?: {
    requestId?: string;
    userId?: string | null;
    detail?: string;
  }
): void {
  const requestId = meta?.requestId || crypto.randomUUID();
  const userId = meta?.userId || null;
  const errorObj = err instanceof Error ? err : new Error(String(err || "Unknown error"));
  const safeMessage = scrubPii(meta?.detail || errorObj.message || "Unexpected error");

  console.error(
    JSON.stringify({
      level: "error",
      timestamp: new Date().toISOString(),
      route,
      requestId,
      userId,
      errorName: errorObj.name,
      message: safeMessage,
    })
  );

  if (process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN) {
    Sentry.withScope((scope) => {
      scope.setTag("route", route);
      scope.setTag("requestId", requestId);
      if (userId) {
        scope.setUser({ id: userId });
      }
      Sentry.captureException(errorObj);
    });
  }
}
