---
name: MedRescue Marketplace
description: High-craft pharmaceutical clearance marketplace design system with pure white ground, ceramic light surfaces, crisp sans-serif typography, and cerulean blue accent. Inspired by leading consumer marketplaces (Amazon, Etsy, Airbnb).

colors:
  # Primary Brand Accent (Cerulean Blue)
  accent-primary: "#0284C7"
  accent-hover: "#0369A1"
  accent-light: "#E0F2FE"
  accent-tint: "#F0F9FF"

  # Neutral Surfaces & Ground
  bg-main: "#FFFFFF"
  bg-surface: "#F8FAFC"
  bg-card: "#FFFFFF"
  bg-subtle: "#F1F5F9"

  # Typography Ramps (WCAG AA Compliant > 7:1)
  text-primary: "#111827"
  text-secondary: "#4B5563"
  text-muted: "#6B7280"

  # Borders & Dividers
  border-subtle: "#E5E7EB"
  border-medium: "#D1D5DB"

  # Semantic Status Ramps
  status-urgent-bg: "#FEF2F2"
  status-urgent-text: "#991B1B"
  status-urgent-border: "#FECACA"

  status-warning-bg: "#FFFBEB"
  status-warning-text: "#92400E"
  status-warning-border: "#FDE68A"

  status-success-bg: "#F0FDF4"
  status-success-text: "#166534"
  status-success-border: "#BBF7D0"
---

# MedRescue Design System & Impeccable Craft Specification

## 1. Core Visual World

MedRescue is designed as a consumer-grade pharmaceutical clearance marketplace inspired by the restraint, scannability, and trust of leading marketplaces (Airbnb, Etsy, Amazon).

- **Ground:** Pure crisp white (`#FFFFFF`) to communicate hygiene, safety, and clinical trustworthiness.
- **Surface Elevation:** Light gray panels (`#F8FAFC`) with subtle 1px borders (`#E5E7EB`) and multi-layer soft ambient shadows. Heavy dark obsidian backgrounds and zero-offset glow effects are prohibited.
- **Single Brand Accent:** `#0284C7` (Sky-600 / Cerulean Blue) for primary actions, active tabs, and key navigational focal points. Hover: `#0369A1`.
- **Zero Emojis:** Prohibit unicode emojis as icons. All visual symbols are rendered with consistent SVG icons from Lucide (`Pill`, `Eye`, `Droplets`, `Bandage`, `ShoppingBag`, `Clock`, `ShieldCheck`).

## 2. Typography & Hierarchy

- **Font Family:** Plus Jakarta Sans (`--font-plus-jakarta`) for UI headings and body copy; JetBrains Mono (`--font-mono`) exclusively for prices, countdown clocks, coordinate telemetry, and cryptographic hash strings.
- **Heading Discipline (Craft Floor):**
  - No eyebrows or kickers above headings. Headings speak directly with their own weight.
  - No gradient text. Emphasis comes from weight (`font-bold`, `font-extrabold`) and size.
  - Tabular numerals (`font-mono tabular-nums`) applied to all volatile counters and currencies.

## 3. Spacing, Depth & Browser Surfaces

- **Spacing Scale:** Strict 8px modular grid (`p-2` = 8px, `p-3` = 12px, `p-4` = 16px, `p-5` = 20px, `p-6` = 24px).
- **Depth:** Multi-layered soft drop shadows:
  - Base Card: `box-shadow: 0 1px 3px 0 rgba(15, 23, 42, 0.05), 0 1px 2px -1px rgba(15, 23, 42, 0.05)`
  - Elevated Card: `box-shadow: 0 10px 15px -3px rgba(15, 23, 42, 0.07), 0 4px 6px -4px rgba(15, 23, 42, 0.04)`
  - Modal: `box-shadow: 0 20px 25px -5px rgba(15, 23, 42, 0.1), 0 8px 10px -6px rgba(15, 23, 42, 0.06)`
- **Themed Browser Surfaces:**
  - Text selection: `background: #E0F2FE`, `color: #0369A1`
  - Input carets: `caret-color: #0284C7`
  - Focus visible rings: `outline: 2px solid #0284C7; outline-offset: 2px`
  - Custom scrollbar: `#CBD5E1` rounded thumb with hover `#94A3B8` on `#F8FAFC` track.

## 4. Mobile Responsiveness & Touch Targets

- Every interactive button, selector, or trigger has a minimum tap target of **44px × 44px**.
- Mobile split view toggle allows seamless switching between Deals List and Interactive Map on small screens (`< 1024px`).
- CartoDB Positron raster tiles ensure fast raster rendering with high contrast against custom white price pills.
