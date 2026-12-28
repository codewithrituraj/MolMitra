# AGENTS.md — Molmitra Engineering & Design Guidelines

**Molmitra** (*mol* = price, *mitra* = friend) is a consumer price-tracking website for India.
**Tagline:** *"Know the real price before you buy."*

All agents and contributors working in this repository must follow these rules.

---

## 1. Engineering Discipline

1. **Plan before coding:** Inspect the repository first, understand existing code and conventions, and outline the plan before making edits.
2. **Do not break working features:** Keep working code intact, preserve existing APIs/contracts, and verify existing tests pass after changes.
3. **Test business logic:** Write unit tests for all non-trivial business logic (e.g., INR formatting, URL parsing/validation, price statistics, alert evaluation, API health checks).
4. **Never commit secrets:** Never commit `.env`, API keys, service-role keys, tokens, or credentials. Only `.env.example` with placeholder values may be committed.
5. **Never scrape sites without permission:** Do not write scrapers, crawlers, or automated fetchers against e-commerce websites without explicit authorization and compliance with site terms / official APIs.
6. **Label sample prices "Demo data":** Any hardcoded, seeded, or illustrative prices, charts, alerts, or notifications must be visibly labeled **"Demo data"**.
7. **Stay in scope:** Only build what is requested for the current phase. Do not prematurely implement later-phase infrastructure.

---

## 2. UI/UX Rules (Top Priority)

**Feel:** A trustworthy friend who knows prices. Clean, calm, premium — never a cluttered deals site.

### Design Tokens & Colour
- **Primary:** Deep Indigo (`#3730A3` / `#4F46E5` depending on theme surface) for primary actions, active navigation, and brand accents.
- **Semantic price colours (strictly scoped):**
  - **Green** is used **only** for price drops.
  - **Red** is used **only** for price rises.
- **Surfaces:** Neutral slate/zinc surfaces with crisp borders and generous whitespace.
- **Themes:** Full support for both **light** and **dark** themes.

### Typography & Numbers
- **One modern font** across the application (e.g., `Plus Jakarta Sans`).
- **Large tabular price numbers** (`font-variant-numeric: tabular-nums` / `tabular-nums`) so prices align cleanly in cards, tables, and comparisons.
- **Indian numbering format:** Always format rupees using the Indian numbering system (`en-IN`), e.g., `₹1,24,999`.

### Layout & Navigation
- **Mobile first:**
  - Bottom navigation bar on phones (`< 768px`).
  - Sidebar navigation on desktop (`>= 768px`).
- **Reusable components:** Build and reuse `PriceCard`, `DealBadge`, `ChartCard`, `Skeleton`, `EmptyState`, `ErrorState`, and `Toast`.

### Accessibility & Motion
- **WCAG AA contrast** across both light and dark themes.
- **Keyboard support** and **visible focus rings** (`focus-visible`) on all interactive controls.
- **Never colour alone:** Always pair green/red price indicators with directional icons and descriptive text (e.g., `↓ 8%` / `Drop`, `↑ 4%` / `Rise`).
- **Respect reduced motion:** Honour `prefers-reduced-motion: reduce` in CSS transitions and chart animations.
- **Subtle, fast animation:** Keep transitions brief and purposeful.

### Integrity
- **No fake statistics, reviews, or urgency:** Never display fabricated user counts, fake star ratings, countdown timers, or artificial scarcity ("Only 2 left!", "45 people viewing").
