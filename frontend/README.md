# SNVORA — Every Celebration, One Destination

A complete, responsive Indian event-services marketplace MVP connecting customers with vetted caterers, wedding & event planners, photographers, makeup artists, mehndi artists, decorators, DJs, and heritage venues.

---

## Tech Stack
- **Frontend:** Next.js 15 (App Router, React 19, TypeScript)
- **Styling:** Tailwind CSS (Deep Plum `#2E094E`, White `#FFFFFF`, Soft Lavender `#F3ECFA`, Subtle Gold `#D4AF37`)
- **Backend:** Next.js API Routes with HMAC-SHA256 signed HTTP-only cookies & scrypt password hashing
- **Database & Storage:** PostgreSQL / Supabase schema & RLS ready (`supabase/schema.sql`), with built-in zero-config local JSON persistence (`./data/snvora-db.json`) for instant testing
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
   - To connect Supabase, run `supabase/schema.sql` in your Supabase SQL Editor and populate `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.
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
- Implemented in `src/lib/commission.ts`, `src/app/api/bookings/[id]/route.ts`, and `supabase/schema.sql`.

---

## Demo Accounts (Pre-Seeded)
- **Customer:** `ananya@example.com` / `Customer@123`
- **Service Provider:** `velvetpetals@snvora.in` / `Provider@123`
- **Administrator:** `admin@snvora.in` / `Admin@123`
