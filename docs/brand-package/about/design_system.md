# The Payments Nerd — design system

Design system extracted from thepaymentsnerd.co using Taste Labs' Engine.

## Overview

- **Brand:** The Payments Nerd
- **Source:** https://www.thepaymentsnerd.co
- **Page:** Core Marketing / Homepage
- **Industry:** Fintech / Payments Media
- **Primary purpose:** Convert payments professionals to daily newsletter subscribers by establishing credibility through editorial principles and autonomous methodology
- **Main CTA:** subscribe →

## Brand identity

A clean, editorial design system built on a muted paper-tone background with deep green accents and bold black typography. The layout employs generous whitespace, monospaced labels, and clear typographic hierarchy reminiscent of serious financial publications. Strong use of numbered lists and structured content blocks reinforces the methodical, evidence-based brand identity.

- **Copy tone:** Authoritative, Precise, Independent
- **Visual keywords:** editorial, structured, methodical, minimal, authoritative, utilitarian
- **Accent strategy:** Deep green (#0A7A47) used sparingly for accent labels, numbered markers, and primary CTAs against a neutral off-white paper background
- **Visual highlights:** Bold typographic emphasis on key phrases; numbered principles create visual anchoring; black borders and dividers establish clear content hierarchy

### Style

**Swiss Style / International Typographic Style** (secondary: Corporate)

### Strategy

The visual identity deliberately mirrors serious financial publications to signal authority and rigor to payments professionals drowning in noise. The numbered editorial principles, explicit methodology sections, and 'autonomous by default, auditable by design' positioning create trust through transparency—critical for an audience whose decisions carry material consequences. The restrained green accent and clean typography avoid fintech flash in favor of institutional credibility, positioning the newsletter as essential infrastructure intelligence rather than another marketing channel.

**Target audience**

- Product and strategy professionals in payments infrastructure who need to track regulatory and market changes
- Risk, policy, and investment professionals at banks, fintechs, and networks who require primary-source intelligence
- Partnership and integration leaders evaluating payments ecosystem developments for strategic decisions

## Colours

### Baseline

#### Ink Black — `#0A0F0D`

_Dark_

The core foreground color that establishes stark contrast for primary typography, thick structural rules, and inverted sections.

Use for:
- Headings and primary text
- Thick structural borders
- Inverted section background
- Logo wordmark

Shades: `#1A2620`

#### Muted Pine — `#55695F`

_Cool Color_

A desaturated green-gray serving as a muted tone for metadata, navigation, and supplementary details.

Use for:
- Top navigation links
- Footer text and legal links
- Secondary eyebrow labels

### Secondary

#### Paper White — `#F4F7F5`

_Light_

The foundational light canvas for the page, with its darker shades providing subtle structural dividers and its pure white rendering high-contrast text.

Use for:
- Global page background
- Section dividers and borders
- Primary CTA text
- Text inside inverted sections

Shades: `#DCE5E0`, `#FFFFFF`

#### Slate Green — `#3A4A42`

_Cool Color_

A softened dark tone specifically dedicated to readable long-form text and secondary paragraphs.

Use for:
- Body paragraphs
- Subtitles and descriptions

#### Signal Green — `#0A7A47`

_Cool Color_

The vibrant brand accent deployed exclusively to draw attention to interactivity, typographic highlights, and semantic markers.

Use for:
- Primary CTA background
- Highlighted heading text
- Numbered list indicators
- Primary eyebrow labels

### Notes

- The palette is essentially a monochromatic green scale, moving from a pale minty white to a near-black dark green, naturally evoking the theme of money and finance without being overly literal.
- Typographic hierarchy is strictly enforced through color depth: 'Ink Black' commands headings, 'Slate Green' carries the body text, and 'Muted Pine' recedes for meta-information.
- Accent usage is highly disciplined. 'Signal Green' is the only vivid hue on the page, ensuring that buttons, highlights, and structural numerics immediately catch the eye.

## Typography

### Titles

| Font | Role | Size | Line height | Weight |
|---|---|---|---|---|
| ui-sans-serif | H5 Title | 1.25rem | calc(1.75/1.25) | 700 |
| jetbrainsMono | Mono Micro Title | 12px | 1.375 | 500 |
| ui-sans-serif | H2 Title | 48px | 1.02 | 800 |
| ui-sans-serif | Hero Display | 96px | 0.92 | 800 |
| ui-sans-serif | H1 Title | 52px | 1.02 | 800 |
| ui-sans-serif | H3 Title | 32px | 48px | 800 |

### Paragraphs

| Font | Role | Size | Line height | Weight |
|---|---|---|---|---|
| ui-sans-serif | Body Regular | 16px | 1.625 | 400 |
| ui-sans-serif | Body Large | 17px | 1.625 | 400 |
| ui-sans-serif | Lead Paragraph | 1.25rem | 1.625 | 400 |
| ui-sans-serif | Emphasized Lead | 1.5rem | 1.375 | 700 |
| ui-sans-serif | Body Small Bold | .875rem | calc(1.25/.875) | 600 |
| inter | Body Small Inter | 14px | 1.6 | 400 |
| ui-sans-serif | Body Large Bold | 17px | 29.75px | 700 |

### Labels

| Font | Role | Size | Line height | Weight |
|---|---|---|---|---|
| ui-sans-serif | UI Label | 13px | 1.4 | 500 |
| jetbrainsMono | Code Regular | .875rem | calc(1.25/.875) | 400 |
| jetbrainsMono | Code Medium | 14px | 21px | 500 |
| jetbrainsMono | Code Bold | 14px | 1 | 700 |
| jetbrainsMono | Code Micro | 12px | 1.375 | 400 |
| jetbrainsMono | Code Snippet | 13px | 26px | 400 |

### Other

_Not detected._

### Font files

| Font | CSS font-family | Licensing | File |
|---|---|---|---|
| ui-sans-serif | `ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"` | open | — |
| jetbrainsMono | `"jetbrainsMono","jetbrainsMono Fallback","JetBrains Mono",ui-monospace,"SF Mono",Menlo,Consolas,"Courier New",monospace` | open, self-hosted | https://www.thepaymentsnerd.co/_next/static/media/d4d543e2c04cd1cb-s.p.woff2 |
| inter | `"inter","inter Fallback","Inter",ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif` | open, self-hosted | https://www.thepaymentsnerd.co/_next/static/media/f2603c3a7c2bc2e4-s.p.woff2 |

### Notes

- The system centers around 'ui-sans-serif' for its primary hierarchy, pushing the weight to a heavy 800 for high-impact headings, including a massive 96px Hero Display that compresses its line height to 0.92.
- A robust secondary system uses 'jetbrainsMono' extensively for technical accents, appearing as a 12px micro title and spanning multiple weights (400, 500, 700) for distinct code labels and snippets.
- Paragraph readability is prioritized with generous line heights hovering at 1.625 across regular (16px) and large (17px, 1.25rem) 'ui-sans-serif' variants.

## Layout

- **Classification:** centered symmetric, generous whitespace
- **Grid:** 12 columns, 1rem gutter, 1240px max width
- **Section separation:** Sections are separated by horizontal borders (1px or 2px solid dividers in gray or black), generous vertical padding (py-16 to py-24), and alternating background colors (light gray vs. black). The black CTA section creates dramatic contrast.

### Breakpoints

| Breakpoint | Range |
|---|---|
| Mobile | 0px - 639px (1-2 Columns, 16px gutter) |
| Tablet | 640px - 767px (2 Columns, 32px gutter) |
| Desktop | 768px - 1023px (8-12 Columns, 40px gutter) |
| Large | 1024px+ (12 Columns, 64px gutter) |

A wireframe of the page is in `design_system_annex.md`.

### Notes

- Editorial hierarchy: Large serif display headlines (96px desktop) paired with clean sans-serif body text create a modern editorial feel with strong typographic contrast.
- Breathing room philosophy: Generous vertical spacing (py-16, py-20, py-24) and constrained text widths (max-w-[14ch], max-w-[58ch]) create a spacious, readable rhythm despite dense information.
- Structural punctuation: Heavy use of borders (border-b, border-t-2, border-l-2) in black and gray act as visual anchors and section dividers, reinforcing the 'infrastructure' metaphor with clear structure.
- Monochrome + accent: Teal (#0a7a47) is the only color accent in an otherwise black/white/gray palette, used sparingly for CTAs, labels, and emphasis to guide attention.

## Surfaces

### Solid surfaces

| Surface | Hex | Purpose | Use for |
|---|---|---|---|
| Background Paper | `#F4F7F5` | Light neutral surface covering most of the page, establishing the primary color foundation for the entire interface using the Background token. | Page background and body element; Default surface for content areas; Light theme foundation |
| Dark Section | `#0A0F0D` | Deep dark surface filling a grid component, providing strong contrast for emphasized content using the Text Strong token. | Grid section containers; High-contrast content areas; Dark themed components |
| Accent Focus | `#0A7A47` | Vibrant green accent detail applied to interactive elements, signaling success states and focus points using the Success token. | Inline-flex action elements; Success indicators; Interactive focus states |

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
| `#F4F7F5` | 1px | solid |
| `#0A0F0D` | 1px | solid |

## Interactions

- **Patterns:** sticky header

### Animations

#### wordmark-blink

Cursor blink animation for the logo wordmark, creating a terminal-style blinking effect

```css
@keyframes wordmark-blink { 0%, 49% { opacity: 1 } 50%, to { opacity: 0 } }
```

#### fade-in

Simple opacity fade-in animation for element entry

```css
@keyframes fade-in { 0% { opacity: 0 } to { opacity: 1 } }
```

#### scale-in

Combined opacity and scale animation for modal or card entry

```css
@keyframes scale-in { 0% { opacity: 0; transform: scale(.95) } to { opacity: 1; transform: scale(1) } }
```

#### shake

Horizontal shake animation for form validation errors or attention states

```css
@keyframes shake { 0%, to { transform: translate(0) } 10%, 30%, 50%, 70%, 90% { transform: translate(-4px) } 20%, 40%, 60%, 80% { transform: translate(4px) } }
```

#### spin

Continuous rotation animation for loading spinners

```css
@keyframes spin { to { transform: rotate(1turn) } }
```

#### pulse

Pulsing opacity animation for skeleton loading states

```css
@keyframes pulse { 50% { opacity: .5 } }
```

#### transition-colors

Default color transition token applied to interactive elements like buttons and links

```css
transition: color, background-color, border-color, outline-color, text-decoration-color, fill, stroke 0.15s cubic-bezier(0.4, 0, 0.2, 1)
```

### Notes

- The design system uses a monochromatic green palette with strict color hierarchy: Signal Green (#0A7A47) is reserved exclusively for CTAs and accent markers, while typography depth is controlled through Ink Black (#0A0F0D) for headings and Slate Green (#3A4A42) for body text.
- Button styling is minimal with two distinct variants: a solid primary CTA with subtle rounded corners (3px) using the brand accent, and a sharp-cornered outline button specifically designed for inverted/dark sections.
- The page relies heavily on structural dividers with a clear hierarchy—2px ink-colored rules for major breaks and 1px muted rules for list/section separation—rather than cards or containers for visual organization.

## Buttons and links

### subscribe → (Primary CTA)

Main call-to-action in the navigation bar for newsletter subscription

- **Radius:** rounded
- **Sizes:** Default: JetBrains Mono 15px, padding 12px 14px; Desktop: JetBrains Mono 14px, padding 12px 16px

| State | Background | Text | Border | Opacity | Cursor |
|---|---|---|---|---|---|
| Default | #0A7A47 | #FFFFFF | — | — | — |
| Hover | #086339 | #FFFFFF | — | — | — |
| Disabled | #0A7A47 | #FFFFFF | — | 0.5 | not-allowed |

### Explore the system → (Secondary Outline)

Secondary CTA button used on dark background sections for system exploration

- **Radius:** rounded-none
- **Sizes:** Default: Inter 14px, padding 12px 20px

| State | Background | Text | Border | Opacity | Cursor |
|---|---|---|---|---|---|
| Default | transparent | #F4F7F5 | 1px #F4F7F5 | — | — |
| Hover | #0A7A47 | #F4F7F5 | 1px #0A7A47 | — | — |
| Disabled | transparent | #F4F7F5 | 1px #F4F7F5 | 0.5 | not-allowed |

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
| Section Divider | `#DCE5E0` | 1px | solid | Between content sections; Footer separation |
| Strong Section Divider | `#0A0F0D` | 2px | solid | Below page header; Above numbered lists; Major content block separations |
| List Item Divider | `#DCE5E0` | 1px | solid | Between numbered list items; Grid row separations |
| Vertical Section Divider | `#0A0F0D` | 2px | solid | Two-column editorial layouts; Quote/callout separation |

## Data display

### Charts

_Not detected._

### Tables

_Not detected._

### Tiles

_Not detected._

## Icons

_Not detected._

## Page sections

### Navigation

- **Layout:** Horizontal flex with space-between alignment

- logo: Black text '/thepaymentsnerd' with animated teal square cursor block
- navigation: Plain text links in gray monospace font: 'archive', 'method', 'about'
- button: Solid teal/green button with white text 'subscribe →', rounded corners, monospace font

### Hero

- **Layout:** Centered, left-aligned text with constrained width
- **Headline:** Signal for people who move money.
- **Subheadline:** • Independent payments intelligence

- icon: Small teal square dot accent next to label

### Features

- **Layout:** Two-column grid (5-7 split on desktop)
- **Headline:** Payments is infrastructure. Coverage should be, too.
- **Subheadline:** The thesis

### Features

- **Layout:** Vertical list with numbered items in three-column grid per item
- **Headline:** What we optimise for.
- **Subheadline:** The publication contract

- card: Four numbered principle cards (01-04) with teal monospace numbers, bold headlines, and gray body text. Separated by horizontal dividers.

### Features

- **Layout:** Two-column grid with left content and right sidebar
- **Headline:** People whose decisions have consequences.
- **Subheadline:** Built for

- divider: Vertical black 2px border separating left and right columns

### CTA

- **Layout:** Two-column grid with text left, button right, aligned to bottom
- **Headline:** Autonomous by default. Auditable by design.
- **Subheadline:** How the publication works

- button: Outline button with white border and text 'Explore the system →', hover states change to teal fill

### Features

- **Layout:** Two-column grid
- **Headline:** Sources stay visible. Corrections stay possible.
- **Subheadline:** Accountability

### Footer

- **Layout:** Multi-column grid (4 columns on desktop: logo + 3 link groups)

- logo: Black text '/thepaymentsnerd' with teal square block
- navigation: Three columns of links: 'read' (latest issue, archive, subscribe), 'company' (about, the system, advertise), 'legal' (privacy, terms, cookies). Gray monospace text with hover states.

## Assets

### Logos

| Role | Format | Description | URL |
|---|---|---|---|
| Primary | SVG | The Payments Nerd Primary Logo | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/85a5a9ef-8aca-4a39-b664-020a9886e431/site-assets/logos/primary-inline.svg?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvODVhNWE5ZWYtOGFjYS00YTM5LWI2NjQtMDIwYTk4ODZlNDMxL3NpdGUtYXNzZXRzL2xvZ29zL3ByaW1hcnktaW5saW5lLnN2ZyIsInNjb3BlIjoiZG93bmxvYWQiLCJpYXQiOjE3OTc0NjMyNDEsImV4cCI6MTgwMDA1NTI0MX0.depyYjF06pZpB5SztMQaHt7lTjhm8-q35C4sqJzacRg |
| Favicon | ICO | Favicon ICO | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/85a5a9ef-8aca-4a39-b664-020a9886e431/site-assets/logos/favicon.ico?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvODVhNWE5ZWYtOGFjYS00YTM5LWI2NjQtMDIwYTk4ODZlNDMxL3NpdGUtYXNzZXRzL2xvZ29zL2Zhdmljb24uaWNvIiwic2NvcGUiOiJkb3dubG9hZCIsImlhdCI6MTc5NzQ2MzM2NywiZXhwIjoxODAwMDU1MzY3fQ.gB9P3x-FgsPYR6vhj8T4OsO_vwCFYesHHxcvDf5Qh2E |
| Favicon | SVG | Favicon SVG | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/85a5a9ef-8aca-4a39-b664-020a9886e431/site-assets/logos/favicon.svg?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvODVhNWE5ZWYtOGFjYS00YTM5LWI2NjQtMDIwYTk4ODZlNDMxL3NpdGUtYXNzZXRzL2xvZ29zL2Zhdmljb24uc3ZnIiwic2NvcGUiOiJkb3dubG9hZCIsImlhdCI6MTc5NzQ2MzM2NywiZXhwIjoxODAwMDU1MzY3fQ.2wBOpEyoguskuv4X0JKDz2km6kWSslqQL7cE1ErXLqI |
| Favicon | PNG | Favicon 96x96 | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/85a5a9ef-8aca-4a39-b664-020a9886e431/site-assets/logos/favicon-2.png?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvODVhNWE5ZWYtOGFjYS00YTM5LWI2NjQtMDIwYTk4ODZlNDMxL3NpdGUtYXNzZXRzL2xvZ29zL2Zhdmljb24tMi5wbmciLCJzY29wZSI6ImRvd25sb2FkIiwiaWF0IjoxNzk3NDYzMzY3LCJleHAiOjE4MDAwNTUzNjd9.9FFL7KFF-xXBBQCgvquQ5BxKWICRXVI3NIQpcS7LHGg |
| Favicon | PNG | Apple Touch Icon | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/85a5a9ef-8aca-4a39-b664-020a9886e431/site-assets/logos/favicon.png?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvODVhNWE5ZWYtOGFjYS00YTM5LWI2NjQtMDIwYTk4ODZlNDMxL3NpdGUtYXNzZXRzL2xvZ29zL2Zhdmljb24ucG5nIiwic2NvcGUiOiJkb3dubG9hZCIsImlhdCI6MTc5NzQ2MzM2NywiZXhwIjoxODAwMDU1MzY3fQ.Wz78G_u9lB68VZcMdRUEreDqW5nqxNwx65gY-O9nmos |

### Media

_Not detected._

## Brand assets

_Not detected._
