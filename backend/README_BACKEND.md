# SNVORA Backend Files

This folder contains all backend API routes, database services, authentication, 2% commission logic, Razorpay integration stubs, and PostgreSQL schema for **SNVORA**.

## Folder Breakdown
- `src/app/api/` — 19 Next.js API Route endpoints:
  - `auth/` (`login`, `register`, `logout`, `me`)
  - `providers/` (`GET` search/filter, `GET/PATCH [id]`)
  - `categories/` (`GET`)
  - `bookings/` (`GET/POST`, `PATCH [id]` with automatic 2% commission ledger sync)
  - `saved-providers/`, `reviews/`, `support/`
  - `upload/` & `uploads/[filename]/`
  - `admin/` (`overview`, `actions`)
  - `payments/` (`create-order`, `verify`, `webhook`)
  - `health/` (diagnostics endpoint)
- `src/lib/` — Core server logic:
  - `auth.ts` (scrypt password hashing & HMAC-SHA256 HTTP-only session cookies)
  - `commission.ts` (2% commission on total deal amount + INR formatting)
  - `db/service.ts` (dual-mode Supabase PostgreSQL + local JSON persistence)
  - `db/supabase-client.ts`, `db/store.ts`, `db/seed-data.ts`
  - `payments/razorpay.ts` (order creation, signature & webhook HMAC verification)
- `src/types/index.ts` — TypeScript domain interfaces
- `supabase/schema.sql` — PostgreSQL tables, RLS policies, grants, and Storage bucket
- `.env.example`, `package.json`, `tsconfig.json` — Environment template and project config *(private `.env.local` secrets are intentionally excluded)*
