# The Payments Nerd — design system

Design system extracted from thepaymentsnerd.co using Taste Labs' Engine.

## Overview

- **Brand:** The Payments Nerd
- **Tagline:** Five critical payments insights. Zero noise.
- **Source:** https://www.thepaymentsnerd.co
- **Page:** Product / Editorial System
- **Industry:** Media / FinTech Publishing
- **Primary purpose:** Explain the autonomous editorial system architecture to establish credibility and differentiate through transparency
- **Main CTA:** subscribe →

## Brand identity

A stark, editorial design combining high-contrast black and white with deep forest green accents. Monospace typography for labels and UI elements paired with bold, tight-tracked display type creates a technical publishing aesthetic. Clean grid structures with generous whitespace emphasize precision and journalistic rigor.

- **Copy tone:** Technical, Authoritative, Transparent
- **Visual keywords:** editorial, technical, precise, austere, journalistic, systematic
- **Accent strategy:** Forest green (#0a7a47) used sparingly for accent labels, numbered markers, and primary CTA to signal trust and verification status
- **Visual highlights:** Small square bullet markers and horizontal rules create visual hierarchy and structure without decorative embellishment

### Style

**Swiss Style / International Typographic Style** (secondary: Corporate)

### Strategy

The visual design directly embodies the brand's core value proposition of auditability and evidence-based journalism. The stark black/white palette with green accents communicates seriousness and trust, while the systematic layout of the five-stage editorial pipeline—complete with 'Produces' and 'Blocks on' metadata—transforms process documentation into a credibility mechanism. This transparency-as-differentiation strategy positions the publication as the antithesis of AI-generated content farms, appealing to payments professionals who demand verifiable intelligence.

**Target audience**

- Payments industry professionals seeking reliable, well-sourced industry intelligence without noise
- FinTech executives and analysts who value editorial transparency and verifiable sourcing methodology
- Technical readers who appreciate systematic, evidence-based content production processes

## Colours

### Baseline

#### Core Ink — `#0A0F0D`

_Dark_

The primary dark anchor of the design, used for major headings, structural borders, and inverse surface backgrounds.

Use for:
- Inverse 'Release contract' section background
- Thick structural borders and dividers
- Wordmark primary fill
- Footer heading text

Shades: `#1A2620`

#### Muted Ink — `#55695F`

_Cool Color_

A desaturated grayish-green that provides visual hierarchy by softening metadata and secondary navigation.

Use for:
- Header navigation links
- Secondary mono labels (e.g., 'Produces')
- Footer text and copyright

### Secondary

#### Paper Canvas — `#F4F7F5`

_Light_

The foundational off-white paper that gives the page an editorial feel, paired with utility borders and pure white text.

Use for:
- Global page background
- Standard section dividers and article borders
- Text on the primary CTA
- Text inside the inverse dark section

Shades: `#DCE5E0`, `#FFFFFF`

#### Body Ink — `#3A4A42`

_Cool Color_

A legible, softened dark green-gray strictly reserved for long-form reading and body paragraphs.

Use for:
- Header lead paragraph
- Article description text
- Unordered list items

#### Signal Green — `#0A7A47`

_Cool Color_

The vibrant, energetic primary accent color that commands attention and indicates interactive or highlighted elements.

Use for:
- Primary 'subscribe' CTA background
- Logo geometric accents
- Numbered list markers
- Highlighted headline text ('Auditable by design.')

### Notes

- The palette is highly disciplined, relying entirely on a monochromatic green-gray scale—from off-white mint to near-black forest green—anchored by a single vibrant green brand color.
- Typography drives the color system: the strict separation between headings (Core Ink), body copy (Body Ink), and metadata (Muted Ink) creates a rigorous, newspaper-like editorial hierarchy.
- An inverted dark section creates a bold structural break in the continuous paper background, giving weight to key manifesto points.

## Typography

### Titles

| Font | Role | Size | Line height | Weight |
|---|---|---|---|---|
| ui-sans-serif | Title Small | 1.5rem | calc(2/1.5) | 800 |
| jetbrainsMono | Monospace Subtitle | 12px | 1.375 | 500 |
| ui-sans-serif | Title Medium | 36px | 1 | 800 |
| ui-sans-serif | Title Large | 48px | 1 | 800 |
| ui-sans-serif | Title X-Large | 52px | 1.02 | 800 |
| ui-sans-serif | Display Title | 56px | 1.02 | 800 |

### Paragraphs

| Font | Role | Size | Line height | Weight |
|---|---|---|---|---|
| ui-sans-serif | Body Small | 15px | 1.625 | 400 |
| ui-sans-serif | Body Large | 1.25rem | 1.625 | 400 |
| ui-sans-serif | Body Medium | 17px | 1.625 | 400 |
| inter | Inter Body Small | 14px | 1.6 | 400 |
| ui-sans-serif | Body Base | 16px | 24px | 400 |
| ui-sans-serif | Display Hero | 96px | 88.32px | 800 |

### Labels

| Font | Role | Size | Line height | Weight |
|---|---|---|---|---|
| ui-sans-serif | UI Label | 13px | 1.4 | 500 |
| ui-sans-serif | UI Label Small | 12px | 16px | 600 |
| jetbrainsMono | Code Block Base | .875rem | calc(1.25/.875) | 400 |
| jetbrainsMono | Code Block Small | .75rem | calc(1/.75) | 400 |
| jetbrainsMono | Code Block Medium | 14px | 21px | 500 |
| jetbrainsMono | Code Block Bold | 14px | 1 | 700 |
| jetbrainsMono | Code Block Alt | 13px | 26px | 400 |

### Other

_Not detected._

### Font files

| Font | CSS font-family | Licensing | File |
|---|---|---|---|
| ui-sans-serif | `ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"` | open | — |
| jetbrainsMono | `"jetbrainsMono","jetbrainsMono Fallback","JetBrains Mono",ui-monospace,"SF Mono",Menlo,Consolas,"Courier New",monospace` | open, self-hosted | https://www.thepaymentsnerd.co/_next/static/media/d4d543e2c04cd1cb-s.p.woff2 |
| inter | `"inter","inter Fallback","Inter",ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif` | open, self-hosted | https://www.thepaymentsnerd.co/_next/static/media/f2603c3a7c2bc2e4-s.p.woff2 |

### Notes

- The typography system relies heavily on `ui-sans-serif` mapped to a bold `800` weight across a wide range of title sizes, from `1.5rem` up to a massive `96px` display hero.
- A dedicated monospace scale using `jetbrainsMono` is employed primarily for labels, stepping through sizes like `.75rem`, `13px`, and `14px` across multiple weights (`400`, `500`, `700`) to establish clear hierarchy in code or technical UI.
- Line heights are tightly constrained for larger titles (e.g., `1` and `1.02` for sizes `36px` to `56px`), while paragraph line heights open up to a highly legible `1.625` for standard reading sizes like `15px` and `1.25rem`.

## Layout

- **Classification:** centered symmetric, grid based strict
- **Grid:** 12 columns, 1rem gutter, 1240px max width
- **Section separation:** Sections are separated by subtle 1px border dividers in light gray (#dce5e0). The dark 'Witness Contract' section uses full-bleed black background for strong contrast. Hero and Operating Model sections use 2px bold black borders for structural emphasis. Whitespace is generous with 4-5rem vertical padding between sections.

### Breakpoints

| Breakpoint | Range |
|---|---|
| Mobile | 0px - 639px (1-2 Columns, 16px gutter) |
| Tablet | 640px - 1023px (2-8 Columns, 32px gutter) |
| Desktop | 1024px+ (12 Columns, 64px gutter) |

A wireframe of the page is in `design_system_annex.md`.

### Notes

- The layout employs a strict editorial grid with technical precision — monospace typography, numbered stages, and version labels reinforce a systematic, engineering-first aesthetic.
- Strategic use of dark section (black background with white text) creates dramatic contrast and visual hierarchy, emphasizing the 'contract' as a critical trust anchor.
- The design balances transparency (visible source links, public rules) with proprietary intelligence (protected algorithms), reflected in the symmetric two-column section that makes this duality explicit.
- Generous whitespace and consistent vertical rhythm (60-80px section padding) create breathing room, allowing dense technical content to remain scannable and authoritative.

## Surfaces

### Solid surfaces

| Surface | Hex | Purpose | Use for |
|---|---|---|---|
| Background | `#F4F7F5` | Light neutral surface covering most of the page, applied via the Bg token to establish a clean, airy base. | Page background; Card surfaces; Default element backgrounds |
| Dark Section | `#0A0F0D` | Deep charcoal component surface with high contrast, using the Text Strong token to anchor emphasis areas. | Dark section or container; High-contrast components; Dominant text surfaces |
| Accent Focus | `#0A7A47` | Vibrant green detail surface marking interaction and success states, defined by the Accent and Focus tokens. | Call-to-action buttons; Success indicators; Interactive focus states |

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

Cursor blink animation for the logo's green square cursor element, creating a terminal-like blinking effect

```css
@keyframes wordmark-blink { 0%, 49% { opacity: 1 } 50%, to { opacity: 0 } }
```

#### fade-in

Simple opacity fade-in animation for content reveal

```css
@keyframes fade-in { 0% { opacity: 0 } to { opacity: 1 } }
```

#### scale-in

Combined scale and fade animation for modal or card entrances

```css
@keyframes scale-in { 0% { opacity: 0; transform: scale(.95) } to { opacity: 1; transform: scale(1) } }
```

#### shake

Horizontal shake animation for form validation errors or attention alerts

```css
@keyframes shake { 0%, to { transform: translate(0) } 10%, 30%, 50%, 70%, 90% { transform: translate(-4px) } 20%, 40%, 60%, 80% { transform: translate(4px) } }
```

#### global-transition

Default transition applied to interactive elements for smooth color and state changes

```css
transition: color, background-color, border-color, outline-color, text-decoration-color, fill, stroke 0.15s cubic-bezier(0.4, 0, 0.2, 1)
```

#### spin

Continuous rotation animation for loading spinners

```css
@keyframes spin { to { transform: rotate(1turn) } }
```

#### pulse

Pulsing opacity animation for skeleton loaders or attention indicators

```css
@keyframes pulse { 50% { opacity: 0.5 } }
```

### Notes

- The design system uses a disciplined monochromatic green-gray palette with a single vibrant Signal Green (#0A7A47) accent, creating a technical/editorial aesthetic reminiscent of command-line interfaces
- Heavy 2px borders (Core Ink) establish strong visual hierarchy for major sections, while 1px light borders provide subtle separation within content areas
- The wordmark-blink animation on the logo cursor creates a distinctive terminal-inspired brand identity that reinforces the technical, systematic positioning of the publication

## Buttons and links

### subscribe → (Primary CTA)

Main call-to-action in navigation header, prompting users to subscribe to the newsletter

- **Radius:** rounded
- **Sizes:** Default (Mobile): JetBrains Mono, monospace 15px, padding 12px 14px; Default (Desktop): JetBrains Mono, monospace 14px, padding 12px 16px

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
- **Background:** `#F4F7F5` (Paper Canvas / --bg)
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
| Section Divider (Heavy) | `#0A0F0D` | 2px | solid | Below page header/hero sections; Above primary content lists to establish hierarchy |
| Section Divider (Light) | `#DCE5E0` | 1px | solid | Between content sections; Within card layouts for column separation; Footer top border |
| Dark Section Divider | `#333333` | 1px | solid | Within inverse/dark background sections; Dividing list items in dark containers |

## Data display

### Charts

_Not detected._

### Tables

_Not detected._

### Tiles

**Process Stage Card** — Five-column card layout displaying workflow stages (Discover, Resolve, Rank, Compose, Release) with numbered markers, descriptions, and metadata fields for 'Produces' and 'Blocks on' outputs

Use for:
- Displaying multi-step processes or workflows
- Showing sequential stages with outputs and blockers
- Editorial or operational methodology documentation

**Release Contract Rule** — Numbered list items (R1-R5) on dark background displaying editorial rules or constraints with monospace numbering and relaxed body text

Use for:
- Displaying rules, contracts, or principles
- High-contrast sections requiring emphasis
- Legal or operational constraints lists

## Icons

_Not detected._

## Page sections

### Navigation

- **Layout:** Horizontal flex - space-between

- logo: SVG logo with green accent cursor, monospace-inspired design
- navigation: Text links in gray monospace font: 'archive', 'method', 'about'
- button: Rectangular teal button with white text 'subscribe →', monospace font

### Hero

- **Layout:** Centered
- **Headline:** Autonomous by default. Auditable by design.
- **Subheadline:** Editorial system · v2026.10

- icon: Small green square dot indicator next to system version label

### Operating Model

- **Layout:** Grid 5-column (responsive: 2-col tablet, 5-col desktop)
- **Headline:** Five bounded stages.
- **Subheadline:** Operating model

- card: Five process cards numbered 01-05, each with green accent numbers, black dot indicators, stage names (Discover, Resolve, Rank, Compose, Release), description text, and 'Produces/Blocks on' metadata

### The Witness Contract

- **Layout:** Split 50/50 (left headline, right list) - dark section
- **Headline:** Fluency never outranks evidence.
- **Subheadline:** The release contract

- card: Dark charcoal/black background with white text
- divider: Subtle dark gray dividers between numbered list items

### Two Column Section

- **Layout:** Grid 2-column (equal width)

- card: Left column: 'Visible assurance' with green label, black headline 'What readers should see.', bulleted list with gray text
- card: Right column: 'Protected advantage' with label, black headline 'What remains proprietary.', bulleted list with gray text

### Technology Stance

- **Layout:** Grid 2-column asymmetric (5/7 split on desktop)
- **Headline:** Models change. The system compounds.
- **Subheadline:** Technology stance

### Footer

- **Layout:** Grid 4-column (responsive: 2-col mobile, 4-col desktop)

- logo: Repeated SVG wordmark with green blinking cursor
- navigation: Four columns of text links: 'read', 'company', 'legal' with respective sub-links in gray monospace

## Assets

### Logos

| Role | Format | Description | URL |
|---|---|---|---|
| Favicon | ICO | The Payments Nerd Favicon (ICO) | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/ec2b8da0-680e-4ebd-a5a6-bd79ad86921a/site-assets/logos/favicon.ico?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvZWMyYjhkYTAtNjgwZS00ZWJkLWE1YTYtYmQ3OWFkODY5MjFhL3NpdGUtYXNzZXRzL2xvZ29zL2Zhdmljb24uaWNvIiwic2NvcGUiOiJkb3dubG9hZCIsImlhdCI6MTc5NzQ2MzE1MiwiZXhwIjoxODAwMDU1MTUyfQ.rQ3cQh21Eb6wQJj8GN8DiVMDXKSmJ1aXi21g9X9fyVA |
| Favicon | SVG | The Payments Nerd Favicon (SVG) | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/ec2b8da0-680e-4ebd-a5a6-bd79ad86921a/site-assets/logos/favicon.svg?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvZWMyYjhkYTAtNjgwZS00ZWJkLWE1YTYtYmQ3OWFkODY5MjFhL3NpdGUtYXNzZXRzL2xvZ29zL2Zhdmljb24uc3ZnIiwic2NvcGUiOiJkb3dubG9hZCIsImlhdCI6MTc5NzQ2MzE1MiwiZXhwIjoxODAwMDU1MTUyfQ.vZdB6DLNR0LWF8wkPoX6KOMKDsorOObfPQAXn6Jzh_8 |
| Favicon | PNG | The Payments Nerd Favicon (96x96 PNG) | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/ec2b8da0-680e-4ebd-a5a6-bd79ad86921a/site-assets/logos/favicon.png?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvZWMyYjhkYTAtNjgwZS00ZWJkLWE1YTYtYmQ3OWFkODY5MjFhL3NpdGUtYXNzZXRzL2xvZ29zL2Zhdmljb24ucG5nIiwic2NvcGUiOiJkb3dubG9hZCIsImlhdCI6MTc5NzQ2MzE1MiwiZXhwIjoxODAwMDU1MTUyfQ.6mNTE9U0AzNRF-LX7eFu_Sso8RuvrHr9vToEBoFo2Os |
| Favicon | PNG | The Payments Nerd Apple Touch Icon | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/ec2b8da0-680e-4ebd-a5a6-bd79ad86921a/site-assets/logos/favicon-2.png?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvZWMyYjhkYTAtNjgwZS00ZWJkLWE1YTYtYmQ3OWFkODY5MjFhL3NpdGUtYXNzZXRzL2xvZ29zL2Zhdmljb24tMi5wbmciLCJzY29wZSI6ImRvd25sb2FkIiwiaWF0IjoxNzk3NDYzMTUyLCJleHAiOjE4MDAwNTUxNTJ9.FKsAxN8OT_mvySeC3jCbr--KMps4MJx2CdzqTBIp4Zk |
| Primary | SVG | The Payments Nerd Primary Logo | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/ec2b8da0-680e-4ebd-a5a6-bd79ad86921a/site-assets/logos/primary-inline.svg?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvZWMyYjhkYTAtNjgwZS00ZWJkLWE1YTYtYmQ3OWFkODY5MjFhL3NpdGUtYXNzZXRzL2xvZ29zL3ByaW1hcnktaW5saW5lLnN2ZyIsInNjb3BlIjoiZG93bmxvYWQiLCJpYXQiOjE3OTc0NjMxNTIsImV4cCI6MTgwMDA1NTE1Mn0.8ipBzEWeTQZoXKHTp8F6nKav8AT3WisUxc3tZtKIjd8 |

### Media

_Not detected._

## Brand assets

_Not detected._
