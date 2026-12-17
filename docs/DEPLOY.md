# SNVORA Production Deployment & Verification Checklist

Use this checklist before onboarding live customers, service providers, or enabling Razorpay payments.

---

## 1. Supabase Database & Backups
1. **Enable Backups / PITR:**
   - In the Supabase Dashboard, go to **Database → Backups**.
   - On Free tier, schedule regular `pg_dump` exports; on Pro+, confirm **Daily Backups** or **Point-in-Time Recovery (PITR)** is enabled before live customer traffic.
2. **Apply SQL Migrations in Exact Order:**
   Run the files inside `frontend/supabase/migrations/` in **Supabase SQL Editor** (or via Supabase CLI `supabase db push`) strictly in filename order:
   1. `frontend/supabase/migrations/20261214000000_init.sql`
   2. `frontend/supabase/migrations/20261214000001_hardening.sql`
   3. `frontend/supabase/migrations/20261216000002_supabase_auth_and_tokens.sql`
3. **Seed Initial Categories:**
   - Run `frontend/supabase/seed-categories.sql` in the SQL Editor (safe and idempotent via `ON CONFLICT DO NOTHING`).
4. **Configure Supabase Auth Settings:**
   - In **Authentication → URL Configuration**, set **Site URL** to `https://snvora.vercel.app` (or your custom `.in` domain).
   - Ensure `public.users` rows for newly registered accounts start unverified (`email_verified_at IS NULL`) and are verified via `/verify-email`. Existing pre-migration `scrypt` users keep working seamlessly and auto-link to `auth.users` on first login.
5. **Create the Production Admin Account:**
   Run from `frontend/` (never put the admin password on the command line):
   ```bash
   NEXT_PUBLIC_SUPABASE_URL="https://<your-project>.supabase.co" \
   SUPABASE_SERVICE_ROLE_KEY="<your-service-role-key>" \
   npm run create-admin -- "admin@yourdomain.in" "Admin Full Name" "+9198XXXXXXXX"
   ```
   Enter a strong 10+ character password at the hidden prompt (or pass via `SNVORA_ADMIN_PASSWORD`).

---

## 2. Secret Hygiene & Vercel Environment Variables
Confirm `SUPABASE_SERVICE_ROLE_KEY` exists **ONLY** in Vercel Project Settings (**Settings → Environment Variables** → Production/Preview) and in your password manager — **never** in Git, `.env.example`, client code (`src/components/*`), or `NEXT_PUBLIC_*` variables.

Verify the following Vercel environment variables are set:
- **Required:**
  - `NEXT_PUBLIC_APP_URL` = `https://snvora.vercel.app` (or custom `.in` domain)
  - `SNVORA_SESSION_SECRET` = strong random 32+ character secret (`openssl rand -base64 48`)
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY` *(server-only)*
  - `NEXT_PUBLIC_ENABLE_DEMO_LOGIN` = `false`
- **Shared Rate Limiting (Upstash Redis):**
  - `UPSTASH_REDIS_REST_URL`
  - `UPSTASH_REDIS_REST_TOKEN`
- **Transactional Emails (Resend):**
  - `RESEND_API_KEY`
  - `RESEND_FROM_EMAIL` (e.g. `SNVORA <no-reply@yourdomain.in>`)
- **Error Tracking & Source Maps (Sentry):**
  - `NEXT_PUBLIC_SENTRY_DSN`
  - `SENTRY_DSN`
  - `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` *(build-only)*
- **Payments (when activating live Razorpay):**
  - `NEXT_PUBLIC_RAZORPAY_KEY_ID`
  - `RAZORPAY_KEY_SECRET` *(server-only)*
  - `RAZORPAY_WEBHOOK_SECRET` *(server-only)*

---

## 3. Verify Upstash Shared Rate Limiting (`429` Test)
After setting `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in Vercel and redeploying, confirm that rate limiting works across serverless instances (not falling back to per-instance memory):

1. Check Vercel runtime logs to ensure **no** warning appears for `"Rate limiting is using per-instance memory"`.
2. Send repeated login requests with a dummy bad password from a terminal (`login:email` blocks at 10 attempts per 10 minutes; `login:ip` blocks at 20):
   ```bash
   for i in $(seq 1 12); do
     code=$(curl -s -o /dev/null -w "%{http_code}" \
       -X POST "https://snvora.vercel.app/api/auth/login" \
       -H "Content-Type: application/json" \
       -H "Origin: https://snvora.vercel.app" \
       -d '{"email":"ratelimit-test@example.com","password":"wrong-password-123"}')
     echo "Attempt $i -> HTTP $code"
   done
   ```
   On Windows PowerShell:
   ```powershell
   1..12 | ForEach-Object {
     $resp = Invoke-WebRequest -Uri "https://snvora.vercel.app/api/auth/login" -Method POST `
       -Headers @{ "Origin" = "https://snvora.vercel.app" } `
       -ContentType "application/json" `
       -Body '{"email":"ratelimit-test@example.com","password":"wrong-password-123"}' `
       -SkipHttpErrorCheck
     "Attempt $_ -> HTTP $($resp.StatusCode)"
   }
   ```
3. Confirm attempts `1–10` return `401` and attempts `11–12` return **`429`** (with a `Retry-After` header), and confirm an `snvora:rl:*` key appears in the Upstash Console Data Browser.

---

## 4. Monitoring & Uptime Verification
- Verify `GET https://snvora.vercel.app/api/health` returns `200 OK` with `{"status":"ok","db":"ok","timestamp":"..."}`.
- Configure an external uptime monitor (BetterStack / UptimeRobot) per [`docs/MONITORING.md`](./MONITORING.md).
- Trigger a test error or verify Sentry receives events cleanly without logging PII (`email`, `phone`, `token`).
