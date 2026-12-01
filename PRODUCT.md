# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Field workers** in industrial workplaces (labs, warehouses, plants). They are often on a phone, sometimes gloved, under poor light. Their jobs: scan a chemical label to understand its GHS hazards, check into a zone by QR code, see which PPE that zone requires, and receive safety alerts from their supervisor.
- **Supervisors / admins** who own an organization. Their jobs: assess an area by scanning its chemicals, create zones with required PPE, print zone QR codes, register monitoring stations (IP or device cameras), watch live PPE compliance, and send alerts to specific workers.
- **Household users** (secondary). They scan anonymously from `/scan` to understand a product label at home, and they collect pictograms in the Hazdex.

## Product Purpose

The product turns a GHS pictogram, or a worker standing in front of a camera, into plain-language safety information and an action: what the hazard is, which PPE applies, and who is out of compliance right now. Success means a worker knows what to wear before entering a zone, and a supervisor sees a violation within seconds.

## Positioning

- GHS pictogram recognition and OCR run on the device (onnxruntime-web + Tesseract.js). Label images never leave the browser.
- PPE compliance detection runs server-side (ONNX Runtime, optional OpenVINO) against the zone's own required-PPE list, so a violation is defined per zone, not globally.

## Operating Context

- Mobile browser for workers: camera scanning, QR check-in, dashboard of current zone and alerts.
- Desktop for supervisors: dashboard with zones, QR codes, monitoring stations, and live camera feeds with detection overlays.
- Backend: FastAPI on Railway. Frontend: Next.js 16 on Vercel. Data and auth: Supabase (RLS, realtime on alerts and PPE events).

## Capabilities and Constraints

- Nine GHS pictogram classes. PPE model classes: Helmet, Gloves, Vest, Boots, Goggles, plus `no_*` violation classes. The model has no `no_vest` class, so a missing vest cannot be flagged.
- Roles: `admin` and `worker`, scoped to an `org_id` in `profiles`.
- Copy is mixed English and Indonesian in places. English is the primary UI language.
- Detection thresholds, class mappings and model files are product behavior: they must not change for visual reasons.

## Brand Commitments

- Name: ChemSafe (product); GHS-Lens (scanner); Hazmon / Hazdex (collectible pictogram cards for the household flow).
- Logo: `frontend/public/chemsafe-logo.png`.
- One light "label paper" theme on every screen, taken from the logo. Three colours only: paper `#FAF8F5`, ink `#1C1917`, rust `#B54D17` (tokens in `frontend/src/app/globals.css`). Rust marks hazards, violations and the brand accent; ink marks compliant/neutral. Status always carries an icon or a word as well.
- Type: Geist (UI), Geist Mono (identifiers), Caveat (one handwritten accent word at a time, echoing the crayon logo).
- Household / public screens use the floating pill navbar; workplace screens (`/admin/*`, `/worker/*`) use the sidebar shell with translucent panels.
- GHS pictograms are drawn with a rust diamond frame (the one accent colour stands in for regulatory red).

## Evidence on Hand

- No real customer testimonials, usage statistics or benchmarks exist. Never fabricate them.
- Real data shown in the UI comes only from Supabase (zones, scans, ppe_events, worker_alerts) and the backend analytics endpoint.

## Product Principles

1. Safety information is never decorative: severity, PPE and violations must be readable at a glance and never conveyed by colour alone.
2. A transient toast is never the only place a safety event exists. Alerts and violations persist in the dashboards.
3. Field-first: the worker flow must work one-handed on a phone in poor conditions.
4. Privacy by default: label recognition stays on the device.

## Accessibility & Inclusion

WCAG 2.1 AA target. Gloved or one-handed use calls for large touch targets (≥44px). Respect reduced motion. Severity must be stated in text or by icon, not colour alone.
