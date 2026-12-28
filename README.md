# Molmitra

**Tagline:** *"Know the real price before you buy."*

Molmitra (*mol* = price, *mitra* = friend) is a calm, trustworthy consumer price-tracking website for India.

> **Demo Data Notice:** All sample product prices, 90-day charts, alerts, and notifications in the demo catalogue are clearly labeled **Demo data**. No live e-commerce scraping is performed.

---

## Architecture

```
molmitra/
├── AGENTS.md                 # Engineering, security & UI/UX guidelines
├── render.yaml               # Render single-worker FastAPI deployment config
├── .env.example              # Environment variable template (never commit secrets)
├── database/
│   └── migrations/
│       ├── 001_initial_schema.sql
│       ├── 002_phase2_auth_catalog.sql
│       ├── 003_phase3_product_submissions.sql
│       └── 004_phase6_notifications.sql
├── backend/                  # FastAPI + APScheduler + PriceProvider + Intelligence
│   ├── app/
│   │   ├── auth/             # Supabase JWT verification (JWKS + HS256)
│   │   ├── providers/        # PriceProvider interface + 25-item DemoProvider
│   │   ├── routers/          # products, intelligence, watchlist, alerts, notifications
│   │   └── services/         # pricing, tracker, user_tracking, notifications, intelligence
│   └── tests/                # 43 pytest unit & end-to-end tests
├── frontend/                 # Next.js (App Router) + TypeScript + Tailwind + Recharts
│   ├── public/sw.js          # Web Push Service Worker
│   └── src/                  # Pages, reusable components, Vitest unit tests
└── docs/                     # Architecture & design system docs
```

---

## Screenshots (Placeholders)
- `docs/screenshots/landing-light.png` — Landing page (Light theme, paste-a-link hero & 90-day sample chart)
- `docs/screenshots/explore-mobile.png` — Explore page at 360px (Filter bottom sheet & product cards)
- `docs/screenshots/product-detail-dark.png` — Product page (Dark theme, VerdictCard, 7/30/90d chart & Ask Molmitra drawer)
- `docs/screenshots/compare-desktop.png` — 3-product comparison table & overlaid chart

---

## Installation

### Prerequisites
- **Node.js** 20+ and **npm**
- **Python** 3.11+
- A **Supabase** project

### 1. Supabase Database & Auth
1. In **Supabase → SQL Editor**, run the 4 migrations in order:
   - `database/migrations/001_initial_schema.sql`
   - `database/migrations/002_phase2_auth_catalog.sql`
   - `database/migrations/003_phase3_product_submissions.sql`
   - `database/migrations/004_phase6_notifications.sql`
2. In **Authentication → URL Configuration**, set **Site URL** to `http://localhost:3000` and add `http://localhost:3000/auth/callback` under **Redirect URLs**.

### 2. Environment Variables
Create `frontend/.env.local`:
```env
NEXT_PUBLIC_APP_NAME=Molmitra
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

Create `backend/.env`:
```env
APP_ENV=development
APP_VERSION=0.2.0
CORS_ORIGINS=http://localhost:3000
FRONTEND_URL=http://localhost:3000
ENABLE_SCHEDULER=true
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY
SUPABASE_JWT_SECRET=YOUR_JWT_SECRET
# Optional Phase 6 & 7 keys:
# RESEND_API_KEY=...
# RESEND_FROM_EMAIL=Molmitra <onboarding@resend.dev>
# VAPID_PUBLIC_KEY=...
# VAPID_PRIVATE_KEY=...
# VAPID_SUBJECT=mailto:alerts@example.com
# TELEGRAM_BOT_TOKEN=...
# TELEGRAM_BOT_USERNAME=MolmitraAlertsBot
# GEMINI_API_KEY=...
```

### 3. Run Locally
```bash
# Terminal 1: FastAPI backend (single scheduler lock)
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn app.main:app --reload --port 8000

# Terminal 2: Next.js website
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000`.

---

## Running Tests & Audits
```bash
# Backend (43 tests: auth, pricing, products, tracker, watchlist/alerts, notifications, intelligence, E2E)
cd backend && .venv/bin/pytest -v

# Frontend (17 tests + TypeScript + production build)
cd frontend && npm test && npm run typecheck && npm run build
```

### Actual Lighthouse Scores (Production `next start` on `/`)
- **Mobile:** Performance **100** | Accessibility **92** | Best Practices **96** | SEO **100**
- **Desktop:** Performance **100** | Accessibility **92** | Best Practices **96** | SEO **100**

---

## 2-Minute Demo Script
1. **Landing (`/`):** Paste `https://www.amazon.in/dp/B0DEMO` into the hero box, view the 90-day Demo data chart, and click **Dashboard**.
2. **Auth (`/login` / `/signup`):** Sign up or log in; confirm you return to the page you came from.
3. **Explore (`/explore`):** Type `"MacBook"` for live search suggestions, filter by **Laptops**, sort by **Lowest price**, and click **Submit link** to save a private pending listing (no scraping).
4. **Product Details (`/products/macbook-air-m3-16-512`):** Inspect the above-the-fold price & actions, toggle **7 / 30 / 90 days**, tap **View evidence** on the Verdict card, check **Cheaper alternatives**, and open **Ask Molmitra** to ask a suggested question.
5. **Watchlist & Alerts (`/watchlist`, `/alerts`):** Adjust a target price using the slider or **5% / 10% off** buttons, toggle watchlist with **Undo**, and trigger a test alert on **`/notifications`**.
6. **Compare (`/compare`):** Add a 3rd product and scroll the comparison table horizontally.
7. **Settings (`/settings`):** Verify **Backend API Health → Connected (OK)**, test **Verify token with FastAPI**, and toggle light/dark themes or notification channels.

---

## Deployment Checklist (Vercel + Render + Supabase)
- **Render (`backend/`):** Deploy using `render.yaml` (`--workers 1` + file-lock ensures APScheduler runs once). Set `CORS_ORIGINS=https://molmitra.vercel.app` and `FRONTEND_URL=https://molmitra.vercel.app`.
- **Vercel (`frontend/`):** Root Directory = `frontend`. Set `NEXT_PUBLIC_API_URL` to your Render URL and `NEXT_PUBLIC_SUPABASE_*` keys.
- **Supabase:** Add `https://molmitra.vercel.app` (Site URL) and `https://molmitra.vercel.app/auth/callback` (Redirect URLs).

---

## License
Distributed under the [MIT License](LICENSE).
