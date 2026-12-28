# Molmitra — Design System (Phase 1)

## Brand & Tone
- **Name:** Molmitra (*mol* = price, *mitra* = friend)
- **Tagline:** "Know the real price before you buy."
- **Personality:** Calm, trustworthy, transparent, Indian-first. Never a noisy coupon or deals aggregator.

## Colour Tokens
| Token | Light Theme | Dark Theme | Usage |
| --- | --- | --- | --- |
| Primary | `#3730A3` (Indigo 800) | `#6366F1` (Indigo 500) | Brand accents, primary CTAs, active nav |
| Background | `#F8FAFC` (Slate 50) | `#09090B` (Zinc 950) | Page canvas |
| Surface / Card | `#FFFFFF` | `#111115` | Cards, panels, modals |
| Border | `#E2E8F0` (Slate 200) | `#27272A` (Zinc 800) | Hairline dividers |
| Text Primary | `#0F172A` (Slate 900) | `#F4F4F5` (Zinc 100) | Headings, prices |
| Text Muted | `#475569` (Slate 600) | `#A1A1AA` (Zinc 400) | Captions, metadata |
| Price Drop (Green) | `#15803D` (Green 700) | `#4ADE80` (Green 400) | **Only** for price drops |
| Price Rise (Red) | `#B91C1C` (Red 700) | `#F87171` (Red 400) | **Only** for price rises |

## Typography
- **Font:** `Plus Jakarta Sans` (single modern font across UI).
- **Price formatting:** `tabular-nums` + `Intl.NumberFormat('en-IN')` (e.g., `₹1,24,999`).

## Accessibility
- WCAG AA contrast ratios on all text and badges.
- Price changes always pair colour with directional icons (`ArrowDownRight` / `ArrowUpRight` / `Minus`) and text labels.
- Keyboard navigation with clear `focus-visible` outlines.
- `prefers-reduced-motion: reduce` disables non-essential transitions and chart animations.
