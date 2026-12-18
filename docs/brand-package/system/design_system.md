# The Payments Nerd — design system

Design system extracted from thepaymentsnerd.co using Taste Labs' Engine.

## Overview

- **Brand:** The Payments Nerd
- **Tagline:** Five critical payments insights. Zero noise.
- **Source:** https://www.thepaymentsnerd.co
- **Page:** Product / System/Method
- **Industry:** Media / Fintech Publishing
- **Primary purpose:** Explain the autonomous editorial system and methodology to establish credibility and differentiate from AI-generated content through transparency
- **Main CTA:** subscribe →

## Brand identity

A minimal, editorial design system built on a soft paper-white background with high-contrast ink typography and sparse forest-green accents. The layout follows a structured, documentation-style grid with heavy use of monospace type for labels, numbered stages, and system versioning that evokes technical specification documents.

- **Copy tone:** Technical, Authoritative, Transparent
- **Visual keywords:** editorial, systematic, documentation-style, technical, transparent, precise
- **Accent strategy:** Forest green (#0a7a47) used sparingly for numbered labels, accent text, CTAs, and status indicators to highlight system mechanics against neutral ink-on-paper palette
- **Visual highlights:** Structural dividers, numbered stage cards, and contrasting dark section (ink background) used to emphasize the release contract principles

### Style

**Swiss Style / International Typographic Style** (secondary: Corporate)

### Strategy

The visual design directly reinforces The Payments Nerd's core value proposition: trustworthy, auditable journalism in an era of AI-generated content. The documentation-style layout, version numbering, and explicit 'Produces/Blocks on' system mechanics transform editorial methodology into a verifiable product feature. The ink-on-paper palette and monospace technical labels signal seriousness and precision to payments professionals who operate in a highly regulated, accuracy-critical domain. The contrasting dark 'release contract' section creates visual emphasis for the brand's key promise—fluency never outranks evidence—establishing competitive differentiation against less rigorous fintech media.

**Target audience**

- Payments industry professionals and fintech executives seeking reliable, well-sourced industry intelligence
- Technical readers who value methodology transparency and evidence-based reporting over AI-generated content
- Newsletter subscribers in fintech who want curated insights without noise or speculation

## Colours

### Baseline

#### Ink Black — `#0A0F0D`

_Dark_

The foundational dark color used for primary text, thick structural borders, and stark inverted sections.

Use for:
- Primary heading text and logo fills
- Thick section-dividing borders
- Inverted dark section background
- Small decorative square accents

Shades: `#1A2620`

#### Sage Gray — `#55695F`

_Cool Color_

A desaturated, mid-tone green used for metadata, muted navigation links, and footer copy to establish visual hierarchy.

Use for:
- Header navigation links
- Eyebrow labels and metadata terms
- Footer links and copyright text

### Secondary

#### Paper — `#F4F7F5`

_Light_

The default background color that tints the entire page with a subtle green hue, paired with slightly darker tints for structural lines.

Use for:
- Primary page background
- Subtle divider lines and component borders
- Text color on inverted dark sections
- Primary CTA button text

Shades: `#DCE5E0`, `#FFFFFF`

#### Slate Green — `#3A4A42`

_Cool Color_

A softer alternative to the primary ink, used exclusively for dense paragraph text to reduce reading fatigue.

Use for:
- Hero introduction paragraphs
- Body copy in the operating model cards
- Bullet points in the feature lists

#### Terminal Green — `#0A7A47`

_Cool Color_

The vibrant brand accent used to draw attention to interactive elements, brand moments, and structural numbering.

Use for:
- Primary CTA button background
- Numeric step indicators
- Highlight text in the hero heading
- Category eyebrow labels

### Notes

- Monochromatic depth: The entire palette is built from a single green hue, varying only in lightness and saturation to create a cohesive, technical 'terminal' aesthetic.
- Editorial structure: The design relies heavily on contrasting borders—thick, dark lines paired with thin, muted lines—to compartmentalize information like a broadsheet newspaper.
- Controlled accenting: The bright brand green is deployed with high discipline, reserved strictly for primary actions, numbering, and semantic highlights to guide the reader's eye through dense text.

## Typography

### Titles

| Font | Role | Size | Line height | Weight |
|---|---|---|---|---|
| ui-sans-serif | Heading Small | 1.5rem | calc(2/1.5) | 800 |
| jetbrainsMono | Monospace Kicker | 12px | 1.375 | 500 |
| ui-sans-serif | Heading Medium | 36px | 1 | 800 |
| ui-sans-serif | Heading Large | 48px | 1 | 800 |
| ui-sans-serif | Display Title | 52px | 1.02 | 800 |
| ui-sans-serif | Hero Display | 56px | 1.02 | 800 |

### Paragraphs

| Font | Role | Size | Line height | Weight |
|---|---|---|---|---|
| ui-sans-serif | Body Small | 15px | 1.625 | 400 |
| ui-sans-serif | Body Large | 1.25rem | 1.625 | 400 |
| ui-sans-serif | Lead Paragraph | 17px | 1.625 | 400 |
| inter | Inter Body Small | 14px | 1.6 | 400 |
| ui-sans-serif | Body Regular | 16px | 24px | 400 |
| ui-sans-serif | Jumbo Display | 96px | 88.32px | 800 |

### Labels

| Font | Role | Size | Line height | Weight |
|---|---|---|---|---|
| ui-sans-serif | UI Label Medium | 13px | 1.4 | 500 |
| ui-sans-serif | UI Label Small | 12px | 16px | 600 |
| jetbrainsMono | Code Regular | .875rem | calc(1.25/.875) | 400 |
| jetbrainsMono | Code Small | .75rem | calc(1/.75) | 400 |
| jetbrainsMono | Code Medium Weight | 14px | 21px | 500 |
| jetbrainsMono | Code Bold | 14px | 1 | 700 |
| jetbrainsMono | Code Loose Line | 13px | 26px | 400 |

### Other

_Not detected._

### Font files

| Font | CSS font-family | Licensing | File |
|---|---|---|---|
| ui-sans-serif | `ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"` | open | — |
| jetbrainsMono | `"jetbrainsMono","jetbrainsMono Fallback","JetBrains Mono",ui-monospace,"SF Mono",Menlo,Consolas,"Courier New",monospace` | open, self-hosted | https://www.thepaymentsnerd.co/_next/static/media/d4d543e2c04cd1cb-s.p.woff2 |
| inter | `"inter","inter Fallback","Inter",ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif` | open, self-hosted | https://www.thepaymentsnerd.co/_next/static/media/f2603c3a7c2bc2e4-s.p.woff2 |

### Notes

- The typographic system creates stark hierarchy by pairing an ultra-heavy `ui-sans-serif` weight 800 for all headings and display sizes (from 1.5rem up to 96px) against standard weight 400 for body paragraphs.
- The robust inclusion of `jetbrainsMono` ranging from .75rem to 14px in multiple weights (400, 500, 700) points to a highly technical interface with rich code or data-table labeling needs.
- Line heights are aggressively tightened for large text (1 and 1.02 for the 48px to 56px titles) to keep multiline lockups compact, while paragraph line heights open up to a generous 1.6 to 1.625 for optimal readability.

## Layout

- **Classification:** generous whitespace, centered symmetric
- **Grid:** 12 columns, 1.5rem gutter, 1240px max width
- **Section separation:** Sections are separated by 1px solid border lines (var(--rule) / #dce5e0 in light mode, #1e2c25 in dark mode), alternating with generous vertical padding (py-16 / py-20 / py-24 = 4-6rem). One dramatic contrast section uses solid black background (var(--ink)) with white text. Thick 2px black borders emphasize key section breaks (hero bottom, stage grid top).

### Breakpoints

| Breakpoint | Range |
|---|---|
| Mobile | 0px - 639px (1-2 Columns, 16px / 1rem padding) |
| Tablet | 640px - 767px (2 Columns, 32px / 2rem padding, sm: prefix) |
| Desktop | 768px - 1023px (2-5 Columns, 40px / 2.5rem padding, md: prefix) |
| Large | 1024px+ (12 Columns, 64px / 4rem padding, lg: prefix) |

A wireframe of the page is in `design_system_annex.md`.

### Notes

- Design language emphasizes editorial credibility through generous whitespace, restrained color palette (teal accent #0a7a47, black ink, light gray paper), and typographic hierarchy driven by JetBrains Mono (monospace) for labels and Inter (sans-serif) for body content.
- Single dramatic dark section (black background, white text) creates focal point mid-page and reinforces 'auditable by design' messaging through visual contrast and structured numbered list (R1-R5).
- Five-stage card grid uses responsive breakpoints to collapse from 5 columns (lg) → 2 columns (md/tablet) → 1 column (mobile), maintaining consistent card min-height (360px) and bottom-aligned metadata structure ('Produces' / 'Blocks on').
- Responsive typography scales aggressively: headline drops from 96px (lg) → 72px (sm) → 46px (mobile) with tight letter-spacing (-.045em) and line-height (.92), creating compressed display aesthetic.

## Surfaces

### Solid surfaces

| Surface | Hex | Purpose | Use for |
|---|---|---|---|
| Background | `#F4F7F5` | Light neutral page background covering most surfaces, using the Bg, Background, Paper token to establish the primary canvas color. | Page base layer; Section container backgrounds; Card or panel defaults |
| Dark Section | `#0A0F0D` | High-contrast dark surface applied to a grid section, using the Ink, Text Strong token for emphasis and content separation. | Hero or feature section; Content emphasis area; Semantic strong background |
| Accent Focus | `#0A7A47` | Compact green accent surface marking interactive or success states, using the Accent, Success, Focus token for user feedback. | Call-to-action button; Success indicator; Focus highlight on interactive element |

### Gradients

_Not detected._

## Elevation

### Shadows

_Not detected._

### Borders

| Colour | Width | Style |
|---|---|---|
| `#DCE5E0` | 1px | solid |
| `#0A0F0D` | 2px | solid |
| `#333333` | 1px | solid |

## Interactions

- **Patterns:** sticky header

### Animations

#### wordmark-blink

Terminal-style cursor blink animation for the logo wordmark, running at 1.06s intervals.

```css
@keyframes wordmark-blink { 0%, 49% { opacity: 1 } 50%, 100% { opacity: 0 } }
```

#### fade-in

Simple opacity fade-in animation for content reveals.

```css
@keyframes fade-in { 0% { opacity: 0 } to { opacity: 1 } }
```

#### scale-in

Combined scale and fade animation for modal or card entrances.

```css
@keyframes scale-in { 0% { opacity: 0; transform: scale(0.95) } to { opacity: 1; transform: scale(1) } }
```

#### shake

Horizontal shake animation for form validation errors or attention-grabbing feedback.

```css
@keyframes shake { 0%, to { transform: translate(0) } 10%, 30%, 50%, 70%, 90% { transform: translate(-4px) } 20%, 40%, 60%, 80% { transform: translate(4px) } }
```

#### spin

Continuous 360-degree rotation for loading spinners.

```css
@keyframes spin { to { transform: rotate(1turn) } }
```

#### pulse

Pulsing opacity animation for skeleton loading states.

```css
@keyframes pulse { 50% { opacity: 0.5 } }
```

#### global-ease

Default transition token applied to interactive elements for smooth color state changes.

```css
transition: color, background-color, border-color, outline-color, text-decoration-color, fill, stroke 0.15s cubic-bezier(0.4, 0, 0.2, 1)
```

#### transform-transition

Transition token for transform-based animations like hover lifts and scale effects.

```css
transition: transform, translate, scale, rotate 0.15s cubic-bezier(0.4, 0, 0.2, 1)
```

### Notes

- The design system uses a disciplined monochromatic green palette with Terminal Green (#0A7A47) reserved exclusively for interactive elements (CTA button, numbered indicators, accent labels) creating clear affordance signaling.
- Typography hierarchy relies on JetBrains Mono for labels and UI elements while Inter handles body text, establishing a technical/editorial voice consistent with the 'payments nerd' brand positioning.
- The page demonstrates strong editorial structure through three distinct divider weights (2px black, 1px gray, 1px dark) that create clear visual hierarchy without decorative elements, echoing newspaper/broadsheet design conventions.

## Buttons and links

### subscribe → (Primary CTA)

Primary call-to-action button in the navigation bar for newsletter subscription. High-contrast terminal green background with white monospace text.

- **Radius:** rounded
- **Sizes:** Mobile: JetBrains Mono 15px, padding 12px 14px; Desktop: JetBrains Mono 14px, padding 12px 16px

| State | Background | Text | Border | Opacity | Cursor |
|---|---|---|---|---|---|
| Default | #0A7A47 | #FFFFFF | — | — | — |
| Hover | #086339 | #FFFFFF | — | — | — |
| Disabled | #0A7A47 | #FFFFFF | — | 0.5 | not-allowed |

- **Links:** text-decoration: none

## Navigation

### Top bar

- **Height:** 68px
- **Position:** sticky
- **Background:** `#F4F7F5` (var(--bg))
- **Border bottom:** 1px solid #DCE5E0

### Announcement bar

_Not detected._

### Tabs

_Not detected._

## Structure

### Accordion

_Not detected._

### Dividers

| Divider | Colour | Thickness | Style | Use for |
|---|---|---|---|---|
| Section Divider (Heavy) | `#0A0F0D` | 2px | solid | Below page headers; Above major content grids; To create strong visual hierarchy breaks |
| Content Divider (Light) | `#DCE5E0` | 1px | solid | Between cards in a grid; Above metadata footers within cards; Footer section boundaries |
| Dark Section Divider | `#333333` | 1px | solid | Dividing list items on dark backgrounds; Maintaining separation in high-contrast sections |

## Data display

### Charts

_Not detected._

### Tables

_Not detected._

### Tiles

**Process Stage Card** — Five-column card grid displaying the bounded stages of the editorial system. Each card has a numbered indicator, heading, description, and metadata footer with 'Produces' and 'Blocks on' fields.

Use for:
- Displaying sequential workflow steps
- Breaking down complex processes into discrete phases
- Showing input/output relationships for each stage

**Release Contract List** — Numbered ordered list on dark background displaying editorial rules. Each item has a monospace rule number prefix (R1-R5) in accent green.

Use for:
- Presenting sequential rules or principles
- High-contrast sections requiring visual emphasis
- Contractual or policy statements

**Two-Column Feature List** — Side-by-side comparison lists with labeled sections, thick top border, and bullet points. Used to contrast visible vs proprietary information.

Use for:
- Comparing two related categories
- Transparency vs confidentiality disclosures
- Feature breakdowns with clear section headers

## Icons

_Not detected._

## Page sections

### Navigation

- **Layout:** Horizontal flex, space-between, sticky top

- logo: Monospace text '/thepaymentsnerd' with animated teal square block cursor, SVG format, width 176px desktop / 236px large screens
- navigation: Horizontal nav links in monospace font (archive, method, about) in gray text that hover to black
- button: Solid teal green 'subscribe →' button with white text, rounded corners, hover darkens to #086339

### Hero

- **Layout:** Centered, left-aligned content block
- **Headline:** Autonomous by default. Auditable by design.
- **Subheadline:** Editorial system · v2026.10

- icon: Small teal square dot accent (1.5rem × 1.5rem) next to metadata label

### Features

- **Layout:** Five-column grid on desktop, 2-column on tablet, 1-column on mobile
- **Headline:** Five bounded stages.
- **Subheadline:** Operating model

- card: Five stage cards (#01-#05: Discover, Resolve, Rank, Compose, Release) with white/light background, numbered with teal monospace labels, min-height 360px, borders between, structured with 'Produces' and 'Blocks on' metadata at bottom
- divider: 2px solid black top border above card grid

### Principles

- **Layout:** Two-column split, dark background section
- **Headline:** Fluency never outranks evidence.
- **Subheadline:** The release contract

- card: Dark section with black background (#0a0f0d / var(--ink)), white text, left column has headline, right column has numbered list (R1-R5) with teal monospace labels, divided by dark gray lines (#333)

### Information

- **Layout:** Two-column grid, equal weight
- **Headline:** What readers should see. / What remains proprietary.
- **Subheadline:** Visible assurance / Protected advantage

- divider: 2px solid black top border above bulleted lists in each column

### Philosophy

- **Layout:** 12-column grid: 5 columns headline, 7 columns body
- **Headline:** Models change. The system compounds.
- **Subheadline:** Technology stance

### Footer

- **Layout:** Four-column grid on desktop (1.6fr + three 1fr columns), two-column on mobile
- **Headline:** Five critical payments insights. Zero noise. Daily. Made for the payments community.

- logo: Repeated SVG logo with teal accent block, 190px width
- navigation: Three link columns (read, company, legal) in monospace font, gray text with hover to black, organized under bold column headers

## Assets

### Logos

| Role | Format | Description | URL |
|---|---|---|---|
| Favicon | ICO | The Payments Nerd ICO Favicon | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/2bf7084f-c0b3-44f3-9a9e-097e3f744e96/site-assets/logos/favicon.ico?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvMmJmNzA4NGYtYzBiMy00NGYzLTlhOWUtMDk3ZTNmNzQ0ZTk2L3NpdGUtYXNzZXRzL2xvZ29zL2Zhdmljb24uaWNvIiwic2NvcGUiOiJkb3dubG9hZCIsImlhdCI6MTc5NzQ2MzM3MiwiZXhwIjoxODAwMDU1MzcyfQ.nFqGdny-5upRWF5hJWkYCQ9OZmfO0To63oOM7S1sX40 |
| Favicon | SVG | The Payments Nerd SVG Favicon | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/2bf7084f-c0b3-44f3-9a9e-097e3f744e96/site-assets/logos/favicon.svg?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvMmJmNzA4NGYtYzBiMy00NGYzLTlhOWUtMDk3ZTNmNzQ0ZTk2L3NpdGUtYXNzZXRzL2xvZ29zL2Zhdmljb24uc3ZnIiwic2NvcGUiOiJkb3dubG9hZCIsImlhdCI6MTc5NzQ2MzM3MiwiZXhwIjoxODAwMDU1MzcyfQ.W0YCAgwbq6isxLuL5rQyS3i-NaOvY1YMuARNYfVWjMw |
| Favicon | PNG | The Payments Nerd 96x96 PNG Favicon | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/2bf7084f-c0b3-44f3-9a9e-097e3f744e96/site-assets/logos/favicon-2.png?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvMmJmNzA4NGYtYzBiMy00NGYzLTlhOWUtMDk3ZTNmNzQ0ZTk2L3NpdGUtYXNzZXRzL2xvZ29zL2Zhdmljb24tMi5wbmciLCJzY29wZSI6ImRvd25sb2FkIiwiaWF0IjoxNzk3NDYzMzcyLCJleHAiOjE4MDAwNTUzNzJ9.26FHElazPwkQSyC2nedqIt7lNRzrgX5f7F05BFUrJ-o |
| Favicon | PNG | The Payments Nerd Apple Touch Icon | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/2bf7084f-c0b3-44f3-9a9e-097e3f744e96/site-assets/logos/favicon.png?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvMmJmNzA4NGYtYzBiMy00NGYzLTlhOWUtMDk3ZTNmNzQ0ZTk2L3NpdGUtYXNzZXRzL2xvZ29zL2Zhdmljb24ucG5nIiwic2NvcGUiOiJkb3dubG9hZCIsImlhdCI6MTc5NzQ2MzM3MiwiZXhwIjoxODAwMDU1MzcyfQ.XYZDPm1p3sFQohgPqaZsQSlQ9hQiMXiYxd0_Arb5U_w |
| Primary | SVG | The Payments Nerd Primary Wordmark | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/2bf7084f-c0b3-44f3-9a9e-097e3f744e96/site-assets/logos/primary-inline.svg?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvMmJmNzA4NGYtYzBiMy00NGYzLTlhOWUtMDk3ZTNmNzQ0ZTk2L3NpdGUtYXNzZXRzL2xvZ29zL3ByaW1hcnktaW5saW5lLnN2ZyIsInNjb3BlIjoiZG93bmxvYWQiLCJpYXQiOjE3OTc0NjMxOTQsImV4cCI6MTgwMDA1NTE5NH0.bCGjAIeQqnyt2QQyJbIR5JAZvRbBL6Ly-98nlTr6Hko |

### Media

_Not detected._

## Brand assets

_Not detected._
