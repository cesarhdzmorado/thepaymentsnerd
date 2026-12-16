# thepaymentsnerd — design system

Design system extracted from thepaymentsnerd.co using Taste Labs' Engine.

## Overview

- **Brand:** thepaymentsnerd
- **Tagline:** Five critical payments insights. Zero noise.
- **Source:** https://www.thepaymentsnerd.co
- **Page:** Resources / Newsletter Issue
- **Industry:** Media / Newsletter / Fintech
- **Primary purpose:** Deliver curated daily payments industry news and drive newsletter subscriptions
- **Main CTA:** Subscribe →

## Brand identity

A clean, editorial design combining monospace typography for headlines and labels with a minimal sage-green accent color. The light paper-like background and structured card-based layouts evoke a modern financial newspaper, prioritizing readability and professional credibility.

- **Copy tone:** Authoritative, Concise, Technical
- **Visual keywords:** editorial, utilitarian, monospace, structured, minimalist, professional
- **Accent strategy:** Single sage-green (#0a7a47) accent used sparingly for story indicators, links, and the primary CTA button against a neutral paper-toned background.
- **Visual highlights:** Numbered story indicators and bordered card containers create visual hierarchy; dashed borders for secondary content blocks provide subtle differentiation.

### Style

**Swiss Style / International Typographic Style** (secondary: Brutalism)

### Strategy

The visual design establishes thepaymentsnerd as a credible, no-nonsense source for payments professionals who value efficiency over entertainment. The editorial structure—numbered stories, linked primary sources, and clear date-based navigation—signals rigor and transparency, building trust with time-constrained industry insiders. The monospace typography and understated green accent create a distinctive identity that feels technical and authoritative without being sterile, while strategic CTA placement throughout the issue page maximizes subscription conversion among engaged readers.

**Target audience**

- Payments industry professionals seeking daily regulatory and market updates
- Fintech executives and product managers tracking competitive developments
- Banking and PSP compliance officers monitoring global payment regulations
- Investors and analysts following fintech M&A, fundraising, and product launches

## Colours

### Baseline

#### Ink Pine — `#1A2620`

_Dark_

The foundational dark ink used for strong typography, primary headings, and core brand elements.

Use for:
- Primary headings (e.g., issue date, article titles)
- Brand wordmark fill
- Footer section headers

Shades: `#0A0F0D`

#### Sage Gray — `#55695F`

_Cool Color_

A muted secondary tone applied to metadata, subtle typography, and form component borders.

Use for:
- Navigation links and footer text
- Article metadata (timestamps, sources, tags)
- Email input field borders

Shades: `#6C8176`

### Secondary

#### Mint Paper — `#DCE5E0`

_Light_

The structural foundation of the layout, defining the page canvas, elevated card surfaces, and separating lines.

Use for:
- Global page and navigation background
- Article and 'what's hot' card surfaces
- Structural dividers and card borders
- Primary subscribe button text

Shades: `#FFFFFF`, `#F4F7F5`

#### Forest Slate — `#3A4A42`

_Cool Color_

A softened dark green serving specifically as the color for long-form body copy to reduce eye strain.

Use for:
- Main article paragraph text
- 'Did you know' explanatory prose
- Snippet descriptions in the news list

#### Terminal Green — `#0A7A47`

_Cool Color_

A vibrant, high-contrast green acting as the sole brand accent and interactive color.

Use for:
- Primary 'Subscribe' button backgrounds
- Inline text links ('read the source', 'read more')
- Numeric list markers (02, 03, 04)
- Wordmark cursor and accent details

### Notes

- Monochromatic Discipline: The entire palette is built on a single green hue, shifting only lightness and saturation to create depth, avoiding any competing secondary colors.
- Typographic Hierarchy: The design uses three distinct shades of green-gray for text (Ink Pine for headings, Forest Slate for body, Sage Gray for meta), achieving a clear editorial hierarchy purely through color.
- Accent Restraint: The vibrant Terminal Green is used sparingly but consistently, creating a tech-forward 'terminal' aesthetic that perfectly matches the 'Nerd' brand identity while signaling interactivity.

## Typography

### Titles

| Font | Role | Size | Line height | Weight |
|---|---|---|---|---|
| jetbrainsMono | Section Subtitle | 17px | 1.35 | 600 |
| jetbrainsMono | Overline Title | 12px | 1.375 | 500 |
| jetbrainsMono | H1 Display | 44px | 1.12 | 700 |
| jetbrainsMono | H2 Title | 30px | 1.2 | 700 |

### Paragraphs

| Font | Role | Size | Line height | Weight |
|---|---|---|---|---|
| inter | Body Default | 15px | 1.6 | 400 |
| ui-sans-serif | Lead Paragraph | 20px | 1 | 400 |
| inter | Body Large | 17px | 1.55 | 400 |
| inter | Body Small | 14px | 1.6 | 400 |

### Labels

| Font | Role | Size | Line height | Weight |
|---|---|---|---|---|
| jetbrainsMono | Caption Regular | 12px | 1.375 | 400 |
| jetbrainsMono | Label Medium | 13px | 19.5px | 500 |
| jetbrainsMono | Label Large | 14px | 21px | 500 |
| jetbrainsMono | Label Large Bold | 14px | 1 | 700 |
| jetbrainsMono | Button Large | 16px | 1.375 | 700 |
| jetbrainsMono | Label Regular | 13px | 1.6 | 400 |
| jetbrainsMono | Label Medium Bold | 13px | 20.8px | 700 |
| jetbrainsMono | Button Medium | 16px | 24px | 600 |

### Other

_Not detected._

### Font files

| Font | CSS font-family | Licensing | File |
|---|---|---|---|
| jetbrainsMono | `"jetbrainsMono","jetbrainsMono Fallback","JetBrains Mono",ui-monospace,"SF Mono",Menlo,Consolas,"Courier New",monospace` | open, self-hosted | https://www.thepaymentsnerd.co/_next/static/media/d4d543e2c04cd1cb-s.p.woff2 |
| inter | `"inter","inter Fallback","Inter",ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif` | open, self-hosted | https://www.thepaymentsnerd.co/_next/static/media/f2603c3a7c2bc2e4-s.p.woff2 |
| ui-sans-serif | `ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"` | open | — |

### Text highlights

Link styling is precise and minimal, utilizing a custom `text-decoration-thickness: 1px` on anchor elements to maintain crisp, thin underlines.

### Notes

- The typography system establishes a strong developer-focused aesthetic by utilizing `jetbrainsMono` extensively, assigning it to all titles (up to 44px) and UI labels rather than restricting it to code blocks.
- `inter` is strictly reserved for continuous reading in paragraphs, spanning 14px to 17px with generous 1.55 to 1.6 line heights, ensuring high legibility that contrasts with the monospace headings.
- A dense hierarchy of `jetbrainsMono` labels relies on fine-grained weight and size adjustments (from 12px at 400 weight up to 16px at 700 weight) to clearly delineate UI priority and interactive states.

## Layout

- **Classification:** left aligned flush, generous whitespace
- **Grid:** 12 columns, 1.5rem gutter, 1180px max width
- **Section separation:** Sections are separated by consistent vertical spacing (mt-7, mt-9, mt-11, mt-14) and horizontal rules: either solid 1px borders (border-[var(--border)] #dce5e0) or dashed borders (border-dashed border-[var(--border-strong)] #afc0b6). The design uses alternating card surfaces (white #fff) on a light background (#f4f7f5) with no alternating background colors—separation relies purely on whitespace and borders.

### Breakpoints

| Breakpoint | Range |
|---|---|
| Mobile | 0px - 639px (1 Column, 18px padding) |
| Tablet | 640px - 767px (2 Columns, 40px padding) |
| Desktop | 768px - 1023px (4 Columns, 40px padding) |
| Large | 1024px+ (12 Columns, 40px padding) |

A wireframe of the page is in `design_system_annex.md`.

### Notes

- Monospace typography (JetBrains Mono) throughout creates a technical, newsletter-like aesthetic with consistent rhythm; all UI elements use the same font family for labels, buttons, and metadata.
- Green accent color (#0a7a47) is applied sparingly and consistently: CTAs, links, bullets, and interactive states; maintains strong visual hierarchy without overwhelming the minimalist palette.
- Generous vertical spacing (multiples of 0.25rem: 7, 9, 11, 14) and compact horizontal padding create a narrow, scannable reading column (max-width 900px for content, 1180px for footer grid).
- Card-based content organization with subtle 1px borders and white surfaces on cream background—no shadows or heavy visual weight, emphasizing text hierarchy and whitespace over decoration.

## Surfaces

### Solid surfaces

| Surface | Hex | Purpose | Use for |
|---|---|---|---|
| Background Paper | `#F4F7F5` | A soft off-white solid covering large areas across multiple elements, serving as the primary page foundation with the semantic token Bg, Background, Paper. | Page background; Base surface for content layout; Default fill for body sections |
| Card Surface | `#FFFFFF` | A clean white solid applied repeatedly to article containers, providing high-contrast surfaces for content cards and components with the semantic token Paper 2, Tw Ring Offset Color, Color White. | Article cards and panels; Content containers; Elements requiring white foreground against gray background |
| Accent Success | `#0A7A47` | A deep green solid applied as a small detail across two elements, used for primary actions and success states with the semantic token Accent, Success, Focus. | Interactive links and buttons; Success indicators; Primary call-to-action elements |

### Gradients

_Not detected._

## Elevation

### Shadows

_Not detected._

### Borders

| Colour | Width | Style |
|---|---|---|
| `#DCE5E0` | 1px | solid |
| `#AFC0B6` | 1px | dashed |
| `#DCE5E0` | 1px | dashed |
| `#6C8176` | 1px | solid |
| `#AFC0B6` | 1px | solid |

## Interactions

- **Patterns:** sticky header

### Animations

#### wordmark-blink

Blinking cursor animation for the brand wordmark, creates a terminal-style blinking effect

```css
@keyframes wordmark-blink { 0%, 49% { opacity: 1 } 50%, to { opacity: 0 } }
```

#### fade-in

Simple fade-in animation for elements appearing on screen

```css
@keyframes fade-in { 0% { opacity: 0 } to { opacity: 1 } }
```

#### scale-in

Combined scale and fade animation for modal or card entrances

```css
@keyframes scale-in { 0% { opacity: 0; transform: scale(.95) } to { opacity: 1; transform: scale(1) } }
```

#### shake

Horizontal shake animation for form validation errors

```css
@keyframes shake { 0%, to { transform: translate(0) } 10%, 30%, 50%, 70%, 90% { transform: translate(-4px) } 20%, 40%, 60%, 80% { transform: translate(4px) } }
```

#### global-ease

Default transition timing for color property changes across interactive elements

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
@keyframes pulse { 50% { opacity: .5 } }
```

### Notes

- The design uses a disciplined monochromatic green palette with Terminal Green (#0A7A47) as the sole accent color, creating a cohesive tech-forward 'terminal' aesthetic that reinforces the 'Nerd' brand identity.
- Button states follow a consistent pattern: primary buttons use solid green backgrounds with darker hover states, while ghost/outline buttons use transparent backgrounds with green border+text on hover.
- The wordmark-blink animation (1.06s step-end infinite) creates a terminal cursor effect that is brand-distinctive and respects prefers-reduced-motion by only running when motion preferences allow.

## Buttons and links

### subscribe → (Primary CTA)

Primary call-to-action in the navigation header for newsletter subscription

- **Radius:** rounded-sm
- **Sizes:** Default: JetBrains Mono 15px, padding 12px 14px; Desktop: JetBrains Mono 14px, padding 12px 16px

| State | Background | Text | Border | Opacity | Cursor |
|---|---|---|---|---|---|
| Default | #0A7A47 | #FFFFFF | — | — | — |
| Hover | #086339 | #FFFFFF | — | — | — |
| Disabled | #0A7A47 | #FFFFFF | — | 0.5 | not-allowed |

### Subscribe → (Form Submit)

Email subscription form submit button, appears inline with email input field

- **Radius:** rounded-sm
- **Sizes:** Default: JetBrains Mono 16px, padding 14px 32px

| State | Background | Text | Border | Opacity | Cursor |
|---|---|---|---|---|---|
| Default | #0A7A47 | #FFFFFF | — | — | — |
| Hover | #086339 | #FFFFFF | — | — | — |
| Disabled | #0A7A47 | #FFFFFF | — | 0.5 | not-allowed |

### ← tue 15 dec (Ghost/Outline)

Date navigation button for navigating to previous issues

- **Radius:** rounded-sm
- **Sizes:** Default: JetBrains Mono 13px, padding 10px 12px

| State | Background | Text | Border | Opacity | Cursor |
|---|---|---|---|---|---|
| Default | transparent | #1A2620 | 1px #AFC0B6 | — | — |
| Hover | transparent | #0A7A47 | 1px #0A7A47 | — | — |
| Disabled | transparent | #1A2620 | 1px #AFC0B6 | 0.45 | not-allowed |

- **Button groups:** Date navigation buttons arranged horizontally with consistent spacing (10px spacing)
- **Links:** text-decoration: underline

## Navigation

### Top bar

- **Height:** 69px
- **Position:** sticky
- **Background:** `#F4F7F5` (Mint Paper)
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
| Section Divider | `#DCE5E0` | 1px | solid | Between navigation and content; Footer separator |
| Dashed Divider | `#AFC0B6` | 1px | dashed | Header metadata row; Trivia and teaser sections |
| List Item Divider | `#DCE5E0` | 1px | solid | Between story items in lists; What's hot section item separation |

## Data display

### Charts

_Not detected._

### Tables

_Not detected._

### Tiles

**Story Card** — Full-width card displaying lead story with header metadata bar, headline, body text, and source link

Use for:
- Displaying primary/featured content
- Lead story presentation

**Numbered List Item** — Compact story item with accent-colored number indicator, headline, and source attribution link

Use for:
- Secondary story listings
- Also worth knowing section

**What's Hot Item** — News item with country flag emoji, company name with category tag, description, and read more link

Use for:
- Company news and updates
- Fundraising, M&A, expansion announcements

## Icons

_Not detected._

## Page sections

### Navigation

- **Layout:** Horizontal, space-between alignment

- logo: SVG logo 'The Payments Nerd', green accent color (#0a7a47)
- navigation: Text links in monospace font: 'archive', 'method', 'about' in gray (#55695f)
- button: Green CTA button 'subscribe →' with white text, solid green background (#0a7a47)

### Issue Metadata

- **Layout:** Horizontal flex, dashed border separator

- icon: Green dot bullet '●' indicator

### Date Header

- **Layout:** Left-aligned with controls below
- **Headline:** wednesday 16 december 2026

- button: Outline navigation buttons '← tue 15 dec' and 'latest' with border (#afc0b6), hover green accent

### Intro / Summary

- **Layout:** Single column, left-aligned
- **Subheadline:** EU payment rules and the Bank of England's stablecoin framework cut fraud liability, customer protection and issuer obligations at the center of payments.

### Lead Story

- **Layout:** Card container with header and body
- **Headline:** European Parliament Approves Payment Rules Addressing Fraud and Hidden Fees
- **Subheadline:** story 01/05 · lead

- card: White card (#fff) with 1px border (#dce5e0), rounded corners (3px)
- button: Green text link 'read the source ↗' with arrow icon, underline on hover

### Email Subscription

- **Layout:** Card with horizontal flex layout (mobile stacked)
- **Headline:** get tomorrow's five in your inbox
- **Subheadline:** free · weekday mornings

- form: Email input field with border (#6c8176), light background (#f4f7f5)
- button: Green submit button 'Subscribe →' with solid green background (#0a7a47), white text

### Story List (Also Worth Knowing)

- **Layout:** Numbered list in white card, two-column grid (number + content)
- **Headline:** also worth knowing
- **Subheadline:** 02–05

- card: White card container with border separators between items
- button: Gray text links 'src: [Source Name] ↗' with external arrow, hover green

### Trivia / Did You Know

- **Layout:** Single card with dashed border
- **Headline:** did you know

- card: Light bordered card with dashed border (#afc0b6), rounded corners

### What's Hot (News Highlights)

- **Layout:** Vertical list in white card, two-column grid (flag + content)
- **Headline:** what's hot

- icon: Flag emoji icons (🇬🇧🇺🇸🇭🇰) for country identification
- card: White card with border separators, stacked items
- button: Green text links 'read more ↗' with external arrow icon

### Footer Teaser

- **Layout:** Single card with dashed border
- **Subheadline:** tomorrow's issue drops thursday. morning drop. be three steps ahead. one email. five stories. zero filler.

- card: Light bordered card with dashed border, promotional copy

### Footer

- **Layout:** Multi-column grid (4 columns on desktop, 2 on mobile)
- **Subheadline:** Five critical payments insights, Zero noise. Daily. Made for the payments community.

- logo: SVG logo repeat, green accent
- navigation: Three columns of links: 'read', 'company', 'legal' — gray text with green hover

## Assets

### Logos

| Role | Format | Description | URL |
|---|---|---|---|
| Favicon | ICO | Site favicon in ICO format | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/c6fbc871-cbad-44aa-bb27-890a82e7165c/site-assets/logos/favicon.ico?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvYzZmYmM4NzEtY2JhZC00NGFhLWJiMjctODkwYTgyZTcxNjVjL3NpdGUtYXNzZXRzL2xvZ29zL2Zhdmljb24uaWNvIiwic2NvcGUiOiJkb3dubG9hZCIsImlhdCI6MTc5NzQ1NzEyMywiZXhwIjoxODAwMDQ5MTIzfQ.I-N90xMeI_wVWqC0daHvtp25MMsMT8DjK69nB_cZUlQ |
| Favicon | SVG | Site favicon in SVG format | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/c6fbc871-cbad-44aa-bb27-890a82e7165c/site-assets/logos/favicon.svg?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvYzZmYmM4NzEtY2JhZC00NGFhLWJiMjctODkwYTgyZTcxNjVjL3NpdGUtYXNzZXRzL2xvZ29zL2Zhdmljb24uc3ZnIiwic2NvcGUiOiJkb3dubG9hZCIsImlhdCI6MTc5NzQ1NzEyMywiZXhwIjoxODAwMDQ5MTIzfQ.nBE0fqsRX--wkwbbIf-hylZpIM__ucXbo3VdP_V3eD0 |
| Favicon | PNG | Site favicon in PNG format (96x96) | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/c6fbc871-cbad-44aa-bb27-890a82e7165c/site-assets/logos/favicon-2.png?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvYzZmYmM4NzEtY2JhZC00NGFhLWJiMjctODkwYTgyZTcxNjVjL3NpdGUtYXNzZXRzL2xvZ29zL2Zhdmljb24tMi5wbmciLCJzY29wZSI6ImRvd25sb2FkIiwiaWF0IjoxNzk3NDU3MTIzLCJleHAiOjE4MDAwNDkxMjN9.rs12cYfsYp7vHnUj7RO3-l85-Tj1MHwOdZs2inRm22o |
| Favicon | PNG | Apple Touch Icon | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/c6fbc871-cbad-44aa-bb27-890a82e7165c/site-assets/logos/favicon.png?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvYzZmYmM4NzEtY2JhZC00NGFhLWJiMjctODkwYTgyZTcxNjVjL3NpdGUtYXNzZXRzL2xvZ29zL2Zhdmljb24ucG5nIiwic2NvcGUiOiJkb3dubG9hZCIsImlhdCI6MTc5NzQ1NzEyMywiZXhwIjoxODAwMDQ5MTIzfQ.rNXYQc-TfMw5KuXs1KUj-cz8xzEQvsCrM9_7zgsGi48 |
| Primary | SVG | The Payments Nerd Primary Logo | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/c6fbc871-cbad-44aa-bb27-890a82e7165c/site-assets/logos/primary-inline.svg?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvYzZmYmM4NzEtY2JhZC00NGFhLWJiMjctODkwYTgyZTcxNjVjL3NpdGUtYXNzZXRzL2xvZ29zL3ByaW1hcnktaW5saW5lLnN2ZyIsInNjb3BlIjoiZG93bmxvYWQiLCJpYXQiOjE3OTc0NTcxMjMsImV4cCI6MTgwMDA0OTEyM30.l43MGJlkBDAsnE49aCudOfpejLoyXIunSzvTEpPxpmA |

### Media

| Name | Type | Used in | URL |
|---|---|---|---|
| Open Graph Image | image | Meta og:image — social share preview. | https://www.thepaymentsnerd.co/issues/2026-12-16/opengraph-image |
| European Parliament Press Release | document | Linked as the source document for the lead story. | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/c6fbc871-cbad-44aa-bb27-890a82e7165c/site-assets/media/document/european-parliament-press-release.pdf?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvYzZmYmM4NzEtY2JhZC00NGFhLWJiMjctODkwYTgyZTcxNjVjL3NpdGUtYXNzZXRzL21lZGlhL2RvY3VtZW50L2V1cm9wZWFuLXBhcmxpYW1lbnQtcHJlc3MtcmVsZWFzZS5wZGYiLCJzY29wZSI6ImRvd25sb2FkIiwiaWF0IjoxNzk3NDU3MTIzLCJleHAiOjE4MDAwNDkxMjN9.Ir1-0qCB_f9IxsM7FWKEHiUdOgvzsaaQC9DUPaCEFNs |

## Brand assets

_Not detected._
