# Molmitra

**Tagline:** *"Know the real price before you buy."*

Molmitra (*mol* = price, *mitra* = friend) is a calm, trustworthy consumer price-tracking web application for India.

> **Phase 1 Notice:** All sample product prices, charts, alerts, and notifications in Phase 1 are clearly labeled **Demo data**. No live e-commerce scraping is performed.

---

## Tech Stack
- **Frontend (`/frontend`):** Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui patterns, Recharts, Lucide icons, Vitest
- **Backend (`/backend`):** FastAPI, Pydantic v2, Uvicorn, Pytest
- **Database (`/database/migrations`):** Supabase PostgreSQL + Auth SQL schema with Row Level Security (RLS)
- **Docs (`/docs`):** Architecture and design system notes

---

## Prerequisites
- **Node.js** 20+ and **npm**
- **Python** 3.11+

---

## Setup

1. **Clone / open the repository** and copy environment variables:
   ```bash
   cp .env.example .env
   ```
   (Optionally copy `.env.example` to `frontend/.env.local` and `backend/.env` if customizing values.)

2. **Backend setup:**
   ```bash
   cd backend
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   ```

3. **Frontend setup:**
   ```bash
   cd frontend
   npm install
   ```

---

## Running Locally

### 1. Start the FastAPI Backend
```bash
cd backend
.venv/bin/uvicorn app.main:app --reload --port 8000
```
Health check: `http://localhost:8000/health`

### 2. Start the Next.js Frontend
```bash
cd frontend
npm run dev
```
Open `http://localhost:3000` in your browser.
Visit **Settings** (`/settings`) to see the live FastAPI `/health` status indicator.

---

## Running Tests & Checks

### Backend (`pytest`)
```bash
cd backend
.venv/bin/pytest -v
```

### Frontend (`vitest`, TypeScript, and production build)
```bash
cd frontend
npm test
npm run typecheck
npm run build
```

---

## Database Migrations & Supabase Setup (Phase 2)
1. Create a Supabase project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, run the migrations in order:
   - `database/migrations/001_initial_schema.sql`
   - `database/migrations/002_phase2_auth_catalog.sql`
3. In **Authentication -> URL Configuration**, set:
   - **Site URL:** `http://localhost:3000`
   - **Redirect URLs:** `http://localhost:3000/auth/callback`
4. Copy your project keys into `frontend/.env.local` and `backend/.env` (from `.env.example`):
   - Frontend: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_API_URL=http://localhost:8000`
   - Backend: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET` (never expose service key or JWT secret to the frontend).
