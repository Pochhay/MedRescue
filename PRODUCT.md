# MedRescue — Product Context

## Product Summary
MedRescue is a verified near-expiry pharmaceutical clearance marketplace serving Phnom Penh, Cambodia. It connects cost-conscious patients with Ministry of Health (MoH)–licensed pharmacies to purchase safe, quality-verified surplus medications at algorithmically discounted prices before expiration, reducing medical waste while strictly enforcing therapeutic shelf-life safety.

## Target Users & Roles
1. **Patients / Customers (`/`, `/login`)**: Everyday shoppers (including non-technical and senior users) seeking affordable, safe OTC and routine medicines nearby with zero online payment friction (free 2-hour reservation, pay cash/QR at counter).
2. **Pharmacy Store Staff (`/merchant`, `/counter`)**: Pharmacists and counter operators managing clearance inventory batches, verifying TSSG safety thresholds and dynamic markdown pricing, and scanning HMAC-SHA256 pickup passes (including offline PWA resilience).
3. **MoH Platform Regulators (`/regulator`)**: Regulatory administrators onboarding MoH-licensed pharmacies, governing TSSG category safety windows, auditing dispensing ledgers, and monitoring compliance.

## Core Surface Mode
- **Operate Mode** across all surfaces: clarity, calm clinical trustworthiness, instant scannability, WCAG AA+ legibility, and predictable task completion outrank decorative flair.

## Domain Guardrails
- **TSSG Gatekeeper**: Mandatory remaining shelf-life threshold $\Delta t_{\text{safe}} = \text{Course Duration} + \text{Safety Buffer}$.
- **Anti-Hoarding Cap**: Strictly $Q = 1$ pack per reservation with 120-minute physical counter hold lease.
- **No Online Payments**: Reserve free online, inspect box and pay directly at the pharmacy counter.
- **Open-Source Geolocation**: Leaflet + OpenStreetMap tiles, ordered Nearest to Furthest with optional Live GPS and Phnom Penh district selector.
