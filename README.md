# SNVORA — Every Celebration, One Destination

SNVORA is an online event-services marketplace connecting families with event professionals (caterers, decorators, photographers, makeup artists, mehndi artists, DJs, wedding planners, and banquet venues).

- **Live Website:** https://snvora.vercel.app
- **Tech Stack:** Next.js 15, React 19, TypeScript, Tailwind CSS, Supabase (PostgreSQL + Storage)

## Repository Structure

- `frontend/` — Complete Next.js App Router application (UI pages, customer/provider/admin dashboards, components, and integrated API routes).
- `backend/` — Dedicated backend extraction containing Next.js API route handlers (`src/app/api/`), server helpers (`src/lib/`: auth, 2% deal commission ledger, database service, Razorpay integration stubs), TypeScript domain types (`src/types/`), and Supabase PostgreSQL schema (`supabase/schema.sql`).

## Local Setup (Frontend)

```bash
cd frontend
cp .env.example .env.local   # Add your Supabase URL and keys
npm install
npm run dev
```
