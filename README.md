# SNVORA — Every Celebration, One Destination

A complete, responsive Indian event-services marketplace MVP connecting customers with vetted caterers, wedding & event planners, photographers, makeup artists, mehndi artists, decorators, DJs, and heritage venues.

---

## Tech Stack
- **Frontend:** Next.js 15 (App Router, React 19, TypeScript)
- **Styling:** Tailwind CSS (Deep Plum `#2E094E`, White `#FFFFFF`, Soft Lavender `#F3ECFA`, Subtle Gold `#D4AF37`)
- **Backend:** Next.js API Routes with HMAC-SHA256 signed HTTP-only cookies & scrypt password hashing
- **Database & Storage:** PostgreSQL / Supabase schema & RLS ready (`supabase/migrations/`), with built-in zero-config local JSON persistence (`./data/snvora-db.json`) for instant testing
- **Payments:** Razorpay order creation & HMAC signature verification architecture ready (`src/lib/payments/razorpay.ts`)

---

## Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment (optional for local MVP testing):**
   Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
   - Without Supabase keys, SNVORA automatically runs using `./data/snvora-db.json` and `./public/uploads/` so every feature works immediately.
   - To connect Supabase, apply the files in `supabase/migrations/` in order (Supabase CLI `supabase db push`, or paste each file into the SQL Editor), run `supabase/seed-categories.sql`, and set `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
   - For real rate limiting on Vercel, create a free Upstash Redis database and set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`. Without them limits are per serverless instance.
   - To enable Razorpay checkout, populate `NEXT_PUBLIC_RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.

3. **Run development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

---

## SNVORA 2% Commission Model
- SNVORA charges a flat **2% commission on the TOTAL AGREED DEAL AMOUNT** for every successful deal generated through the platform (never just the advance).
- Example: Total Deal = ₹50,000 → SNVORA Commission (2%) = ₹1,000 → Provider Net Payable = ₹49,000.
- Implemented in `src/lib/commission.ts`, `src/app/api/bookings/[id]/route.ts`, and the `bookings.commission_amount` generated column. Amounts keep paise (a ₹12,345 deal gives ₹246.90) and `bookings` is the source of truth that the `commissions` ledger copies.

---

## Demo Accounts (local development only)
These exist only in the local JSON store (`./data/snvora-db.json`, created when Supabase is not configured). They are **never** inserted into Supabase, and the local store refuses to run in production.
- **Customer:** `ananya@example.com` / `Customer@123`
- **Service Provider:** `velvetpetals@snvora.in` / `Provider@123`
- **Administrator:** `admin@snvora.in` / `Admin@123`

## Creating the first real admin (production)
```bash
cd frontend
NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
  npm run create-admin -- you@example.com "Your Name" +919812345678
```
The password is read from a hidden prompt (or `SNVORA_ADMIN_PASSWORD`), never from the command line.

## Scripts
- `npm run typecheck` — TypeScript check
- `npm test` — unit tests (commission maths, rate limiter, origin check)
- `npm run build` — production build

## Known gaps
- There is no forgot-password or email verification flow yet. This needs an email provider (for example Resend) or a move to Supabase Auth.
- `POST /api/auth/register` reveals whether an email is registered (409). Fixing this properly goes together with email verification.
