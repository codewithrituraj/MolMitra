# Molmitra — Phase 1 Architecture

## Overview
Molmitra ("Know the real price before you buy.") is a consumer price-tracking web application for India. Phase 1 establishes the core user experience, design system, application shell, FastAPI health/utility backend, and Supabase PostgreSQL schema.

## Directory Structure
```
molmitra/
├── AGENTS.md                 # Engineering & UI/UX rules
├── README.md                 # Setup, run, and test instructions
├── .env.example              # Environment variable template
├── .gitignore
├── frontend/                 # Next.js (App Router) + TypeScript + Tailwind + Recharts
├── backend/                  # FastAPI API + business logic + pytest suite
├── database/
│   └── migrations/           # Supabase PostgreSQL + Auth SQL migrations
└── docs/                     # Architecture & design system documentation
```

## Phase 1 Scope
- **Frontend (`/frontend`):**
  - Landing page (`/`) with hero, paste-a-product-link input, how it works, sample Recharts price chart, and CTA.
  - Responsive app shell (desktop sidebar + mobile bottom navigation) covering:
    - Dashboard (`/dashboard`)
    - Explore (`/explore`)
    - Compare Products (`/compare`)
    - My Watchlist (`/watchlist`)
    - Price Alerts (`/alerts`)
    - Notifications (`/notifications`)
    - Settings (`/settings`) with live FastAPI `/health` status check.
  - All sample data is clearly labeled **Demo data**.
- **Backend (`/backend`):**
  - FastAPI service with `/health` endpoint, CORS configuration, and tested pricing/URL utilities.
- **Database (`/database/migrations`):**
  - Initial Supabase PostgreSQL schema with Row Level Security (RLS) policies for `profiles`, `products`, `price_history`, `watchlists`, `price_alerts`, and `notifications`.
