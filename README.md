# SNVORA — Every Celebration, One Destination

SNVORA is an online event-services marketplace connecting families with event professionals (caterers, decorators, photographers, makeup artists, mehndi artists, DJs, wedding planners, and banquet venues).

- **Live Website:** https://snvora.vercel.app
- **Tech Stack:** Next.js 15, React 19, TypeScript, Tailwind CSS, Supabase (PostgreSQL + Storage)

## Repository Structure

- `frontend/` — The complete Next.js App Router application: UI pages, dashboards, components and the API routes (`src/app/api/`). Database helpers, auth, the 2% commission engine and the Razorpay integration live in `src/lib/`; SQL migrations are in `supabase/migrations/`.

## Local Setup (Frontend)

```bash
cd frontend
cp .env.example .env.local   # Add your Supabase URL and keys
npm install
npm run dev
```
