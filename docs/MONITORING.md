# SNVORA Monitoring & Uptime Setup

## 1. Error Tracking (Sentry)
SNVORA uses `@sentry/nextjs` (`sentry.server.config.ts`, `sentry.edge.config.ts`, `src/instrumentation.ts`, `src/instrumentation-client.ts`, and `src/app/global-error.tsx`).

Set these environment variables in Vercel (**Settings → Environment Variables**):
- `NEXT_PUBLIC_SENTRY_DSN`: Client + server DSN from your Sentry Next.js project
- `SENTRY_DSN`: Same DSN (or server-specific DSN)
- `SENTRY_ORG`: Your Sentry organization slug (for source map uploads at build time)
- `SENTRY_PROJECT`: Your Sentry project slug
- `SENTRY_AUTH_TOKEN`: Sentry auth token with `project:releases` scope (build-only, never expose to client)

`next.config.ts` wraps the configuration with `withSentryConfig` and removes source maps after upload (`deleteSourcemapsAfterUpload: true`), so stack traces are symbolicated in Sentry without serving source maps publicly.

## 2. Structured Server Logs
API routes log errors via `src/lib/logger.ts` (`logApiError`) as single-line JSON containing `timestamp`, `route`, `requestId` (`x-vercel-id` / `x-request-id` / generated UUID), `userId`, and `errorName`. Emails, mobile numbers, and bearer tokens are scrubbed before logging.

## 3. Uptime Monitor Setup (`GET /api/health`)
`GET /api/health` performs a live lightweight Supabase query (`categories` `head: true`) and returns:
- **`200 OK`**: `{"status":"ok","db":"ok","timestamp":"..."}`
- **`503 Service Unavailable`**: `{"status":"degraded","db":"unreachable","timestamp":"..."}`

### Recommended Free Monitor Setup (UptimeRobot or BetterStack)
1. Create a monitor targeting **`https://snvora.vercel.app/api/health`** (or your custom `.in` domain).
2. Method: **`GET`** every **1–5 minutes**, timeout **10 seconds**.
3. Success assertion: HTTP status **`200`** and JSON keyword `"status":"ok"`.
4. Alert channel: email `snvora2231@gmail.com` (and WhatsApp/Slack/SMS integration if enabled) after 2 consecutive failures.
