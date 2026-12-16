# The Payments Nerd — design system

Design system extracted from thepaymentsnerd.co using Taste Labs' Engine.

## Overview

- **Brand:** The Payments Nerd
- **Source:** https://www.thepaymentsnerd.co/archive
- **Page:** Resources / Archive
- **Industry:** Media / Newsletter / Fintech
- **Primary purpose:** Provide comprehensive access to past newsletter issues, enabling readers to browse and explore historical payments industry coverage
- **Main CTA:** subscribe →

## Brand identity

A clean, editorial design system built on a soft paper-like background with high-contrast black typography and green accents. The layout uses a grid-based newspaper aesthetic with monospace labels, tight tracking on bold headlines, and minimal visual ornamentation to emphasize content hierarchy and readability.

- **Copy tone:** Authoritative, Editorial, Direct
- **Visual keywords:** editorial, utilitarian, newspaper-inspired, monospace-accented, clean, structured
- **Accent strategy:** Forest green (#0a7a47) used sparingly for CTAs, links, and hover states against a neutral paper background, creating clear visual hierarchy without overwhelming the content-first approach.
- **Visual highlights:** Minimal use of highlights; emphasis achieved through typographic weight (extrabold headlines), date numerals in large monospace type, and subtle border rules rather than decorative elements

### Style

**Swiss Style / International Typographic Style** (secondary: Corporate)

### Strategy

The archive page reinforces The Payments Nerd's positioning as a serious, authoritative source for payments industry news through its editorial design language. The newspaper-inspired layout with prominent date typography and consistent issue structure signals reliability and professionalism, while the extensive archive (500+ issues) demonstrates longevity and commitment. The clean, utilitarian aesthetic appeals to time-pressed professionals who value substance over style, with the green accent providing just enough brand personality to feel distinctive without distracting from the content focus.

**Target audience**

- Fintech professionals and payments industry executives seeking daily industry intelligence
- Banking and financial services decision-makers who need to stay current on regulatory and market developments
- Investors and analysts tracking payments ecosystem trends and company news

## Colours

### Baseline

#### Primary Ink — `#0A0F0D`

_Dark_

The deepest dark green-black used for primary typography, solid borders, and logomarks.

Use for:
- Page headings and issue dates
- Wordmark logo paths
- Hero section bottom border

Shades: `#1A2620`

#### Muted Spruce — `#55695F`

_Cool Color_

A mid-tone grayish green serving as the secondary text color for interface navigation and metadata.

Use for:
- Navigation links
- Issue metadata (dates and label sources)
- Footer structural text and copyright

### Secondary

#### Mint Paper — `#DCE5E0`

_Light_

The foundational light tones spanning from the primary page canvas to structural layout boundaries and reversed text.

Use for:
- Page and main card backgrounds
- Structural list dividers and borders
- Reversed text on the primary CTA

Shades: `#F4F7F5`, `#FFFFFF`

#### Signal Green — `#0A7A47`

_Cool Color_

A vibrant green serving as the sole brand accent for interactive elements and brand marks.

Use for:
- Subscribe CTA background
- Logo glyph elements
- Accented section labels

#### Subtitle Ink — `#3A4A42`

_Cool Color_

A dark muted green acting as an intermediary typographic tone between bold ink and muted text.

Use for:
- Hero section introductory subheading

### Notes

- A tightly monochromatic palette revolving entirely around green: even the "black" ink, "white" paper, and "gray" muted text carry strong botanical undertones.
- High reliance on typographic hierarchy: the palette provides three distinct ink brightness levels to clearly establish reading order across heavily text-based content.
- Minimalistic accent strategy: the bold signal green is deployed ultra-sparingly to immediately draw focus to the primary subscription goal and brand logo.

## Typography

### Titles

| Font | Role | Size | Line height | Weight |
|---|---|---|---|---|
| ui-sans-serif | Section Title | 22px | 1.2 | 800 |
| jetbrainsMono | Mono Eyebrow Title | 12px | 1.375 | 500 |
| ui-sans-serif | Hero Display Title | 80px | 0.98 | 800 |

### Paragraphs

| Font | Role | Size | Line height | Weight |
|---|---|---|---|---|
| ui-sans-serif | Lead Paragraph Strong | 16px | 24px | 800 |
| ui-sans-serif | Body Paragraph Base | 16px | 1.6 | 400 |
| inter | Body Paragraph Small | 14px | 1.6 | 400 |

### Labels

| Font | Role | Size | Line height | Weight |
|---|---|---|---|---|
| ui-sans-serif | UI Label Standard | 13px | 1.4 | 500 |
| ui-sans-serif | UI Label Small | 12px | 16.8px | 500 |
| jetbrainsMono | Mono Large UI | 24px | 1 | 500 |
| jetbrainsMono | Mono Label Medium | 14px | 21px | 500 |
| jetbrainsMono | Mono Label Strong | 14px | 1 | 700 |
| jetbrainsMono | Mono Caption | 12px | 1.375 | 400 |
| jetbrainsMono | Code Line Base | 13px | 26px | 400 |

### Other

_Not detected._

### Font files

| Font | CSS font-family | Licensing | File |
|---|---|---|---|
| ui-sans-serif | `ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"` | open | — |
| jetbrainsMono | `"jetbrainsMono","jetbrainsMono Fallback","JetBrains Mono",ui-monospace,"SF Mono",Menlo,Consolas,"Courier New",monospace` | open, self-hosted | https://www.thepaymentsnerd.co/_next/static/media/d4d543e2c04cd1cb-s.p.woff2 |
| inter | `"inter","inter Fallback","Inter",ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif` | open, self-hosted | https://www.thepaymentsnerd.co/_next/static/media/f2603c3a7c2bc2e4-s.p.woff2 |

### Notes

- The typographic system relies heavily on 'jetbrainsMono' across a wide range of label scales (from 12px up to 24px), establishing a highly technical, developer-centric aesthetic for data and code display.
- An extreme hierarchy drop exists between the primary 'Hero Display' at 80px (weight 800) and the next largest title at 22px, placing overwhelming emphasis on the main page hook.
- While 'ui-sans-serif' acts as the foundational type family, 'inter' is notably injected specifically for 14px secondary body paragraphs, indicating a deliberate optimization for dense, smaller-scale reading.

## Layout

- **Classification:** left aligned flush, generous whitespace
- **Grid:** 12 columns, 1rem gutter, 1240px max width
- **Section separation:** Thin 1-2px border lines (color: #dce5e0 / var(--rule)) separate major sections. Generous vertical padding (48-96px) between sections. No alternating backgrounds—consistent off-white (#f4f7f5) throughout. Horizontal rules used sparingly for visual anchors (hero, section headers).

### Breakpoints

| Breakpoint | Range |
|---|---|
| Mobile | 0px - 639px (1-2 Columns, 16-18px gutter) |
| Tablet | 640px - 767px (2 Columns, 18-22px gutter) |
| Desktop | 768px - 1023px (2-3 Columns, 22px gutter) |
| Large | 1024px+ (3-5 Columns, 24px+ gutter) |

A wireframe of the page is in `design_system_annex.md`.

### Notes

- Editorial-first layout prioritizes content hierarchy through typography scale (44px display down to 12px labels) and generous line-height (1.6-1.65 for body text)
- Monochromatic color palette with single accent color (green #0a7a47) used exclusively for interactive elements (CTAs, links, focus states), creating strong visual hierarchy
- Grid-based card system in archive navigation uses 1px borders as structural dividers, forming a unified container rather than individual floating cards—optimized for scannable content density

## Surfaces

### Solid surfaces

| Surface | Hex | Purpose | Use for |
|---|---|---|---|
| Background Paper | `#F4F7F5` | Light neutral background covering most of the page, applying the semantic Background token across many elements for consistent base color. | Page base; Component backgrounds; Default surface color |
| Border Rule | `#DCE5E0` | Muted green-gray surface defining structural dividers within a grid component, following the Border token for visual separation. | Grid dividers; Component borders; Structural edges |
| Accent Success | `#0A7A47` | Deep green detail accent signaling positive or interactive states, expressing the Accent and Success tokens on small UI elements. | Focus states; Success indicators; Interactive highlights |

### Gradients

_Not detected._

## Elevation

### Shadows

| Level | Type | CSS | Use for |
|---|---|---|---|
| Hover Card Shadow | drop | `0 4px 6px -1px var(--tw-shadow-color,#0000001a),0 2px 4px -2px var(--tw-shadow-color,#0000001a)` | Hover states on cards; Interactive surfaces that elevate on hover |

### Borders

| Colour | Width | Style |
|---|---|---|
| `#DCE5E0` | 1px | solid |
| `#0A0F0D` | 2px | solid |

## Interactions

- **Patterns:** sticky header, hover lift

### Animations

#### wordmark-blink

Cursor blink animation for the wordmark logo, alternating opacity between 100% and 0% every 1.06 seconds with step-end timing

```css
@keyframes wordmark-blink{0%,49%{opacity:1}50%,to{opacity:0}}.wordmark-cursor{animation:wordmark-blink 1.06s step-end infinite}
```

#### fade-in

Fades an element in from 0 to 100% opacity over 0.5 seconds with ease-out timing

```css
@keyframes fade-in{0%{opacity:0}to{opacity:1}}.animate-fade-in{opacity:0;animation:fade-in .5s ease-out both}
```

#### scale-in

Scales and fades an element in from 95% scale to 100% scale with opacity transition over 0.3 seconds with ease-out timing

```css
@keyframes scale-in{0%{opacity:0;transform:scale(.95)}to{opacity:1;transform:scale(1)}}.animate-scale-in{opacity:0;animation:scale-in .3s ease-out both}
```

#### shake

Horizontal shake animation translating element -4px and 4px repeatedly over 0.4 seconds with ease-in-out timing

```css
@keyframes shake{0%,to{transform:translate(0)}10%,30%,50%,70%,90%{transform:translate(-4px)}20%,40%,60%,80%{transform:translate(4px)}}.animate-shake{animation:shake .4s ease-in-out}
```

#### transition-colors

Global color transition token applied to links and interactive list items

```css
transition: color, background-color, border-color, outline-color, text-decoration-color, fill, stroke 0.15s cubic-bezier(0.4, 0, 0.2, 1)
```

#### spin

Continuous rotation for loading spinners

```css
@keyframes spin { to { transform: rotate(1turn) } }
```

#### pulse

Pulsing opacity animation for skeleton loading states

```css
@keyframes pulse { 50% { opacity: .5 } }
```

### Notes

- The design system uses a monochromatic green palette with CSS custom properties for seamless light/dark theme switching, with --accent (#0A7A47) as the sole brand color accent.
- Typography hierarchy relies heavily on JetBrains Mono for UI labels and navigation while system sans-serif handles body content, creating a technical/editorial aesthetic.
- Interaction patterns are minimal and functional—subtle background color shifts on hover (paper to paper-2) rather than dramatic transforms, keeping focus on content readability.

## Buttons and links

### subscribe → (Primary CTA)

Primary call-to-action button in navigation header to drive newsletter subscriptions

- **Radius:** rounded-none
- **Sizes:** Default: JetBrains Mono 15px, padding 12px 14px; Desktop: JetBrains Mono 14px, padding 12px 16px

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
| Section Header Divider | `#0A0F0D` | 2px | solid | Below page titles; Major section demarcation |
| List Item Divider | `#DCE5E0` | 1px | solid | Between repeated list items; Article entry separation |
| Section Label Underline | `#DCE5E0` | 1px | solid | Below section headings; Label/content boundary |

## Data display

### Charts

_Not detected._

### Tables

_Not detected._

### Tiles

**Issue Entry Card** — Grid-based list item displaying date badge (day number and abbreviated weekday/month) alongside article headline and source attribution

Use for:
- Displaying archive issue listings
- Chronological content feeds
- Editorial article indices

**Month Archive Card** — Horizontal card showing month/year label with issue count, arranged in a responsive grid for browsing historical content

Use for:
- Archive navigation by month
- Content volume indicators
- Historical browsing interfaces

## Icons

_Not detected._

## Page sections

### Navigation

- **Layout:** Horizontal split with logo left, links right

- logo: Black monospace text '/thepaymentsenerd' with animated green cursor-like box at the end, displayed as SVG
- navigation: Horizontal text links in monospace font (archive, method, about) in gray that turn dark on hover
- button: Green pill-shaped button labeled 'subscribe →' with white text, monospace font

### Hero

- **Layout:** Centered, left-aligned content
- **Headline:** Every issue,
on the record.
- **Subheadline:** Archive

- divider: Thin black horizontal rule (2px) below headline and subtext

### Issues List

- **Layout:** Left-aligned vertical list with grid layout (date badge + content)
- **Headline:** Latest issues

- card: List items with large date numbers (24px monospace) on left, article headlines in bold (20-22px) on right, gray source citations below, hover state changes background to white

### Archive Navigation

- **Layout:** Grid 2-column (mobile) to 3-column (desktop)
- **Headline:** Browse by month

- card: Month cards with bold month/year labels and gray issue counts, separated by 1px gray borders forming a grid, white background with hover state

### Footer

- **Layout:** Grid 4-column layout with logo section spanning 1 column

- logo: Black monospace logo repeat '/thepaymentsenerd' as SVG
- navigation: Four columns of text links in monospace font: read (latest issue, archive, subscribe), company (about, the system, advertise), legal (privacy, terms, cookies). Gray text with hover to dark

## Assets

### Logos

| Role | Format | Description | URL |
|---|---|---|---|
| Favicon | ICO | Favicon (ICO) | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/99609c88-5b77-4d82-88e0-f35be8afee2f/site-assets/logos/favicon.ico?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvOTk2MDljODgtNWI3Ny00ZDgyLTg4ZTAtZjM1YmU4YWZlZTJmL3NpdGUtYXNzZXRzL2xvZ29zL2Zhdmljb24uaWNvIiwic2NvcGUiOiJkb3dubG9hZCIsImlhdCI6MTc5NzQ2MzM1OCwiZXhwIjoxODAwMDU1MzU4fQ._FT3phXHQsxgCURVn-WzZYK7QmyQ9EHADDX679PEQkQ |
| Favicon | SVG | Favicon (SVG) | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/99609c88-5b77-4d82-88e0-f35be8afee2f/site-assets/logos/favicon.svg?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvOTk2MDljODgtNWI3Ny00ZDgyLTg4ZTAtZjM1YmU4YWZlZTJmL3NpdGUtYXNzZXRzL2xvZ29zL2Zhdmljb24uc3ZnIiwic2NvcGUiOiJkb3dubG9hZCIsImlhdCI6MTc5NzQ2MzM1OCwiZXhwIjoxODAwMDU1MzU4fQ.RD6G9t4pAsLLb7MmWFXMT6yDmxH5QIZfaa_W6t90cnE |
| Favicon | PNG | Favicon (96x96 PNG) | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/99609c88-5b77-4d82-88e0-f35be8afee2f/site-assets/logos/favicon-2.png?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvOTk2MDljODgtNWI3Ny00ZDgyLTg4ZTAtZjM1YmU4YWZlZTJmL3NpdGUtYXNzZXRzL2xvZ29zL2Zhdmljb24tMi5wbmciLCJzY29wZSI6ImRvd25sb2FkIiwiaWF0IjoxNzk3NDYzMzU4LCJleHAiOjE4MDAwNTUzNTh9.lXfCV4w4dGdvaoMdPeSkB6L1aZPL9oFZk7BoNa7FZyk |
| Favicon | PNG | Apple Touch Icon | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/99609c88-5b77-4d82-88e0-f35be8afee2f/site-assets/logos/favicon.png?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvOTk2MDljODgtNWI3Ny00ZDgyLTg4ZTAtZjM1YmU4YWZlZTJmL3NpdGUtYXNzZXRzL2xvZ29zL2Zhdmljb24ucG5nIiwic2NvcGUiOiJkb3dubG9hZCIsImlhdCI6MTc5NzQ2MzM1OCwiZXhwIjoxODAwMDU1MzU4fQ.xzASjTOV0xWxzVhwlWxHPY8I1VLJHXY9o8Qj3BIx-_c |
| Primary | SVG | The Payments Nerd Primary Logo | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/99609c88-5b77-4d82-88e0-f35be8afee2f/site-assets/logos/primary-inline.svg?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvOTk2MDljODgtNWI3Ny00ZDgyLTg4ZTAtZjM1YmU4YWZlZTJmL3NpdGUtYXNzZXRzL2xvZ29zL3ByaW1hcnktaW5saW5lLnN2ZyIsInNjb3BlIjoiZG93bmxvYWQiLCJpYXQiOjE3OTc0NjMyMTAsImV4cCI6MTgwMDA1NTIxMH0.I7gp7RvXw015vkVA5ALUNcAG3QRnEsTruBgEBDg3DzA |

### Media

_Not detected._

## Brand assets

_Not detected._
