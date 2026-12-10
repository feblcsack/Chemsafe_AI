# ChemSafe X-Banner — brief

Target: Figma file `X049ouOsA0VCd2BsbNjYWE` (Photovoks — Feature Preview), new page/frame beside "Carousel V3". Follow Carousel V3's iPhone mockup and style.

## Format
- Print size 60 × 160 cm. Figma frame **1772 × 4724** (75 dpi), export PNG @2x = 150 dpi, or PDF.
- Safe margin 3 cm (~89 px) on every side. Top 8 cm and bottom 6 cm are often hidden by the X-stand hooks/base, so nothing critical goes there.
- Readable from 2–3 m: headline ≥ 220 px, body ≥ 56 px in the frame.

## Palette (ChemSafe tokens, no other colours)
| Token | Hex | Use |
|---|---|---|
| paper | #FAF8F5 | background |
| surface | #FFFFFF | cards |
| raised | #F3EFE9 | secondary panels |
| line | #E9E3DA | card borders |
| ink | #1C1917 | text, dark CTA block |
| muted | #5F574F | body copy |
| rust | #B54D17 | accent, hazard words, buttons |

Fonts: Geist (headings/body), Geist Mono (labels like GHS01), Caveat (one handwritten accent word: "hazard", "scan it").

## Layout, top to bottom
1. **Logo strip**: ChemSafe logo left, partner logos right (Universitas Indonesia, Universitas Negeri Jakarta, MNC University), on paper.
2. **Eyebrow pill**: `GHS-Lens / Recognised on your device`.
3. **Headline**: "Read the label." (ink) / "Know the *hazard*." ("Know the" muted, "hazard" Caveat rust, underlined).
4. **Subline**: "ChemSafe turns a phone camera into a hazard label reader. Scan a chemical symbol, understand what it means, and know what to wear before you touch anything."
5. **iPhone cluster** (Carousel V3 mockup): centre hero = `screens/01-hero.png`; tilted behind left = `screens/03-hazdex.png`; behind right = `screens/04-ghs-classes.png`. Soft rust glow behind, Hazmon art (`frontend/public/hazmon/*.jpeg`) as floating cards like the tech icons in the reference.
6. **Feature cards 2 × 2** (white cards, rust icon chip, like the LearningView reference):
   - **GHS Lens**: Point the camera at a label. Nine GHS pictograms recognised on the device and explained in plain language.
   - **Hazdex**: Every hazard you scan becomes a Hazmon card, so next time you already know it.
   - **Zone Watch**: Live PPE detection (helmet, gloves, goggles, boots) checked against each zone's own rules.
   - **Worker Alerts**: QR zone check-in shows the PPE required, and supervisors send alerts straight to workers.
7. **Steps row**: 1 Point · 2 Read · 3 Log · 4 Act (Caveat numerals in rust, as on the site).
8. **CTA block** (ink card, like the site's footer CTA): "The next label you see, *scan it* before you guess." + QR (`assets/qr-chemsafe.png`) + `chemsafe-ai-swart.vercel.app` + "Runs on your device · No account needed to scan".

## Rules
- No invented stats, testimonials or user counts (PRODUCT.md).
- Hazard status always carries a word/icon, not colour alone.
- Copy in English, same as the website (switch to Indonesian if the user asks).

## Assets
- `assets/` logos, QR, ChemSafe logo, full landing screenshot
- `screens/` five 750 × 1624 phone screens cropped from the landing page
