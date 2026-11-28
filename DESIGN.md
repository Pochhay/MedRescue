---
name: MedRescue Clinical Apothecary
description: Calm, high-craft clinical pharmaceutical clearance design system with warm porcelain ground, pure white elevated cards, hairline sage-tinted borders, deep apothecary emerald accent, and midnight slate ink.

colors:
  # Primary Brand Accent (Deep Apothecary Emerald)
  accent-primary: "#0B5D3B"
  accent-hover: "#08482D"
  accent-tint: "#ECF7F1"
  accent-border: "#BDE2CE"

  # Neutral Surfaces & Ground (Warm Clinical Porcelain)
  bg-main: "#F6F8F6"
  bg-surface: "#EEF2EE"
  bg-card: "#FFFFFF"
  bg-subtle: "#F2F5F2"

  # Typography Ramps (WCAG AA/AAA Compliant)
  text-primary: "#0F2438"
  text-secondary: "#3B4D61"
  text-muted: "#5A6B7C"

  # Hairline Borders & Dividers
  border-subtle: "#E1E7E3"
  border-medium: "#CBD5CE"

  # Semantic Status Ramps
  status-urgent-bg: "#FEF2F2"
  status-urgent-text: "#991B1B"
  status-urgent-border: "#FECACA"

  status-warning-bg: "#FFFBEB"
  status-warning-text: "#92400E"
  status-warning-border: "#FDE68A"

  status-success-bg: "#ECFDF5"
  status-success-text: "#065F46"
  status-success-border: "#A7F3D0"
---

# MedRescue Design System — Clinical Apothecary

## 1. Visual World & Restraint
MedRescue operates in **Operate Mode** for clinical clarity and senior-accessible trust:
- **Ground:** Warm clinical porcelain (`#F6F8F6`) softens glare compared to sterile `#FFFFFF`, while crisp white (`#FFFFFF`) elevated cards establish clear figure-ground separation with **1px hairline borders** (`#E1E7E3`) rather than heavy wireframe outlines.
- **No Nested Cards:** Cards never contain bordered inner cards. Internal grouping uses subtle tonal fills (`#F6F8F6`) and 1px hairline dividers (`#E9EEEB`).
- **Single Brand Accent:** Deep Apothecary Emerald (`#0B5D3B`) reserved exclusively for primary CTAs, active tabs/filters, focus rings, and verified clinical trust indicators.
- **Zero Emojis / Zero Decorative Eyebrows:** Consistent `lucide-react` icons at unified stroke weight. Headings carry their own weight without all-caps kickers above them.

## 2. Typography & Tabular Precision
- **Sans Family:** `Plus Jakarta Sans` (weights `400`, `500`, `600`, `700`, `800`). Never use `font-black` (`900`) to avoid synthetic faux-bolding.
- **Monospace Family:** `JetBrains Mono` (`tabular-nums`) strictly for currencies, countdown clocks, lot numbers, and cryptographic identifiers.
- **Scale & Hierarchy:** Clean fixed rem steps with balanced headings (`text-wrap: balance`) and readable body measure (`65ch–75ch`).

## 3. Native Platform & Browser Surfaces
- **Themed Browser Chrome:** `color-scheme: light`, `accent-color: #0B5D3B`, tinted `::selection`, `caret-color`, `:user-invalid` / `:user-valid` field feedback, accessible `scrollbar-color` (`scrollbar-width: auto`), and crisp `:focus-visible` rings.
- **Native `<dialog>` Modals:** Pure-CSS top-layer transitions (`@starting-style` + `transition-behavior: allow-discrete` + `overlay`) respecting `prefers-reduced-motion`, plus `overscroll-behavior: contain` on `dialog:modal` and `dialog::backdrop` to prevent background page scroll chaining.
- **Accessible Interactive Cards:** Container-query responsive `<article class="med-card">` using a stretched heading `<button class="card-trigger">` (`::after { inset: 0 }`) with elevated independent action buttons (`position: relative; z-index: 1`) — zero nested interactive controls.
- **Minimum Touch Targets:** All interactive controls enforce `>= 44px × 44px` hit areas on mobile and desktop.
