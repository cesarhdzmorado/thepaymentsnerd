# The Payments Nerd — brand package (Taste Labs)

Snapshot of the live Console design as Taste Labs' Taste Engine reads it, taken 2026-12-16. It describes the site as built, not as specified: `DESIGN.md` stays the source of truth.

Taste brand: **The Payments Nerd** (`57b8d2cc-3f13-4e6d-8bac-02c923ddbce1`), merged from the eight sources below.

## Contents

| Path | What it is |
|------|------------|
| `foundation.json` | The merged brand: summary, colors with roles and share, logos, logo rules, typography, type scale |
| `<page>/design_system.md` | That page's full design system in Markdown: profile, colors, type, layout, surfaces, buttons, nav, sections |
| `<page>/design_system_annex.md` | ASCII wireframe of the page and icon SVGs |
| `<page>/guidelines.json` | The same design system as structured JSON (feed this to agents) |
| `<page>/crawl/` | What Taste captured: full-page screenshot (1440px wide), HTML, CSS |
| `og-image/` | Brand-asset analysis of the default social card (`brand_asset.json`), plus the original and the flattened image |
| `assets/` | Logos and favicons as Taste found them, and the default social card |

| Page | URL | Extraction |
|------|-----|------------|
| `home` | https://www.thepaymentsnerd.co | `97c97aab` (yours, from the dashboard) |
| `issue` | https://thepaymentsnerd.co/issues/2026-12-16 | `a35eca62` |
| `archive` | https://www.thepaymentsnerd.co/archive | `49ae70dc` |
| `methodology` | https://www.thepaymentsnerd.co/methodology | `f9220ba7` |
| `about` | https://www.thepaymentsnerd.co/about | `08a053e5` |
| `system` | https://www.thepaymentsnerd.co/system | `ec3941cc` |
| `og-image` | https://www.thepaymentsnerd.co/og-image.png | `04cabbce` |

## The brand in one screen (from `foundation.json`)

> The Payments Nerd employs a stark, terminal-inspired identity grounded in JetBrains Mono and a high-contrast palette of dark ink and light canvas. A signature bright green adds distinct accents to the wordmark and interfaces, maintaining a technical yet accessible aesthetic.

| Color | Name | Role | Share | Used for |
|-------|------|------|-------|----------|
| `#0A0F0D` | Primary Ink | neutral | 39.8% | Social card background, inverted sections, headings |
| `#F4F7F5` | Paper Canvas | neutral | 19.9% | Page background |
| `#DCE5E0` | Ledger Paper | neutral | 14.9% | Borders, dividers |
| `#1A2620` | Pine Ink | neutral | 10.0% | Headings, wordmark |
| `#55695F` | Muted Evergreen | neutral | 5.0% | Nav links, metadata |
| `#3A4A42` | Body Slate | neutral | 5.0% | Body copy |
| `#0A7A47` | Brand Emerald | primary | 3.0% | CTA, links, story numbers |
| `#3DF28F` | Green | primary | 0.5% | Wordmark accent on dark |

Type: JetBrains Mono for display, titles and labels (weights 400, 500, 600, 700); Inter 400 for body, 1.55–1.6 line height. Titles step from 44px to 17px, body 14–17px.

Logo rules: dark wordmark on `#F4F7F5`, light wordmark on `#0A0F0D`, green accent in both. Clear space 1.1× the logo height.

## Read with care

- **Light mode only.** Taste's crawler renders the light theme. The dark web theme (`#101915` surfaces, `#3DF28F` as the UI accent) is not in this package except through the social card. Take dark values from `DESIGN.md`.
- **Sampled colors drift.** `#EDF5F0` (social card headline) is a measurement of `#F1F8F4`; `#2C4237` and `#7C968A` are tagged `not_brand` (anti-aliasing) although both are real dark-theme tokens.
- **Known misreads** in the page files: the nav button is 3px radius, not `rounded-none`; the "did you know" box has no beige fill; the 20px "Lead Paragraph" in `ui-sans-serif` is the flag emoji in "what's hot"; the hover shadow exists only on the share buttons.
- **Not covered:** the emails (Taste does not accept emails), and per-issue social cards (`/issues/2026-12-16/opengraph-image` answered HTTP 500 to Taste on 2026-12-16).
