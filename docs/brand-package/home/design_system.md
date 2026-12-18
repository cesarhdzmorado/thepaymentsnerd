# The Payments Nerd — design system

Design system extracted from thepaymentsnerd.co using Taste Labs' Engine.

## Overview

- **Brand:** The Payments Nerd
- **Tagline:** Five critical payments insights. Zero noise. Daily.
- **Source:** https://www.thepaymentsnerd.co
- **Page:** Core Marketing / Homepage
- **Industry:** Media / Newsletter / Fintech
- **Primary purpose:** Drive email newsletter subscriptions by delivering curated daily payments industry intelligence
- **Main CTA:** Subscribe →

## Brand identity

A clean, newspaper-inspired editorial layout with monospace typography creating a professional, information-dense aesthetic. The design pairs a soft sage green accent (#0a7a47) against a light paper background (#f4f7f5), evoking financial publications with modern digital sensibility. Card-based story modules with numbered entries and source citations reinforce credibility and systematic curation.

- **Copy tone:** Authoritative, Concise, Technical
- **Visual keywords:** editorial, data-forward, monospace, utilitarian, information-dense, newspaper-like
- **Accent strategy:** Muted green (#0a7a47) used sparingly for accent labels, links, story numbering, and primary CTA button to guide attention without visual clutter
- **Visual highlights:** Dashed borders on callout sections and subtle card borders create visual hierarchy without heavy styling

### Style

**Swiss Style / International Typographic Style** (secondary: Brutalism)

### Strategy

The visual design directly serves the brand's value proposition of 'zero noise' by stripping away decorative elements and centering the content experience. Monospace typography and numbered story modules signal systematic, rigorous curation while the newspaper-like structure builds trust with time-pressed professionals. The prominent subscribe box positioned alongside lead content creates immediate conversion opportunity without disrupting the reading experience, reinforcing that the newsletter delivers the same high-signal content daily.

**Target audience**

- Payments industry professionals seeking daily intelligence on regulation, compliance, and market movements
- Product and risk leads at banks, fintechs, and payment processors who need actionable briefings
- Partnership and business development executives tracking M&A, funding, and expansion in the payments ecosystem

## Colours

### Baseline

#### Pine Ink — `#1A2620`

_Dark_

The darkest ink on the page, establishing sharp contrast for headings, bolded text, and branding.

Use for:
- Headings and strong emphasis text
- Primary wordmark logo
- Footer section titles

Shades: `#0A0F0D`

#### Muted Evergreen — `#55695F`

_Cool Color_

A desaturated, mid-tone green used extensively for secondary text to create a subtle typographic hierarchy.

Use for:
- Article metadata, dates, and source links
- Navigation menu items
- Footer copyright text
- Input field borders

Shades: `#6C8176`

### Secondary

#### Ledger Paper — `#DCE5E0`

_Light_

The structural foundation of the interface, spanning from subtle section borders to the tinted page canvas and bright card surfaces.

Use for:
- Main page and navigation background
- Article card and subscribe container surfaces
- Divider borders between list items
- Primary CTA text

Shades: `#FFFFFF`, `#F4F7F5`

#### Body Slate — `#3A4A42`

_Cool Color_

The dedicated reading ink, purposefully softer than the headings to reduce eye strain during long-form reading.

Use for:
- Article body copy
- Newsletter introduction text
- 'What's hot' excerpt paragraphs

#### Brand Emerald — `#0A7A47`

_Cool Color_

The sole burst of vibrant saturation on the page, acting as an unmistakable guide for interaction and brand personality.

Use for:
- Primary CTA button backgrounds
- Inline text links and underlines
- Numbered story indicators and decorative bullets
- Logo cursor accent

### Notes

- The palette is strictly monochromatic, built entirely on a spectrum of greens ranging from near-black forest hues to pale mint-tinted off-whites.
- Typography color hierarchy is highly nuanced, actively splitting 'strong' headings, 'soft' reading text, and 'muted' metadata into three distinct shades.
- By keeping the background and typography earthy and subdued, the design allows a single vibrant emerald green to completely dominate the interactive layer.

## Typography

### Titles

| Font | Role | Size | Line height | Weight |
|---|---|---|---|---|
| jetbrainsMono | H3 Title | 18px | 1.35 | 600 |
| jetbrainsMono | Eyebrow Title | 12px | 1.375 | 500 |
| jetbrainsMono | H1 Display | 30px | 1.2 | 700 |
| jetbrainsMono | H2 Title | 20px | 1.25 | 700 |

### Paragraphs

| Font | Role | Size | Line height | Weight |
|---|---|---|---|---|
| inter | Body Regular | 15px | 1.6 | 400 |
| ui-sans-serif | Lead Paragraph | 20px | 1 | 400 |
| inter | Body Large | 17px | 1.55 | 400 |
| inter | Body Small | 14px | 1.6 | 400 |

### Labels

| Font | Role | Size | Line height | Weight |
|---|---|---|---|---|
| jetbrainsMono | Caption Small | 12px | 16.5px | 400 |
| jetbrainsMono | Button Large | 17px | 1.35 | 600 |
| jetbrainsMono | Button Regular | 14px | 21px | 500 |
| jetbrainsMono | Label Bold | 14px | 1 | 700 |
| jetbrainsMono | Label Regular | 13px | 1.5 | 400 |
| jetbrainsMono | Button Small | 13px | 1 | 500 |
| jetbrainsMono | Badge Bold | 13px | 20.8px | 700 |
| jetbrainsMono | Nav Item Large | 16px | 24px | 600 |

### Other

_Not detected._

### Font files

| Font | CSS font-family | Licensing | File |
|---|---|---|---|
| jetbrainsMono | `"jetbrainsMono","jetbrainsMono Fallback","JetBrains Mono",ui-monospace,"SF Mono",Menlo,Consolas,"Courier New",monospace` | open, self-hosted | https://www.thepaymentsnerd.co/_next/static/media/d4d543e2c04cd1cb-s.p.woff2 |
| inter | `"inter","inter Fallback","Inter",ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif` | open, self-hosted | https://www.thepaymentsnerd.co/_next/static/media/f2603c3a7c2bc2e4-s.p.woff2 |
| ui-sans-serif | `ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"` | open | — |

### Text highlights

The design features a precise 1px underline treatment applied specifically to link elements, utilizing `text-decoration-thickness` to create a crisp and consistent visual cue for interactive text.

### Notes

- The typography system leans heavily into a developer-focused aesthetic by utilizing the monospaced 'jetbrainsMono' extensively for both 'titles' (scaling up to 30px at 700 weight) and all 'labels', reserving the sans-serif 'inter' strictly for dense paragraph reading.
- Paragraphs mapped to the 'inter' family follow a tight, highly legible sizing scale from 14px up to 17px at a consistent 400 weight, ensuring optimal reading comfort for body copy across different densities.
- The UI labels employ a granular hierarchy within the 'jetbrainsMono' family, utilizing precise shifts in weight (from 400 to 700) and minor size increments (12px to 17px) to clearly differentiate interactive buttons, badges, and captions.

## Layout

- **Classification:** generous whitespace, centered symmetric
- **Grid:** 12 columns, 1.5rem gutter, 1180px max width
- **Section separation:** Sections are separated by consistent vertical spacing (mt-11 / ~44px on desktop, mt-[30px] on mobile). Key structural separators include: 1) dashed border lines for callout sections (Did You Know, Tomorrow's Teaser), 2) solid border-top for footer, 3) border-bottom on nav and info bar, 4) alternating card backgrounds (white cards on light gray page background)

### Breakpoints

| Breakpoint | Range |
|---|---|
| Mobile | 0px - 639px (1-2 Columns, 18px padding) |
| Tablet | 640px - 767px (2 Columns, 40px padding) |
| Desktop | 768px - 1023px (2-4 Columns, 40px padding) |
| Large | 1024px+ (12 Columns, 64px padding) |

A wireframe of the page is in `design_system_annex.md`.

### Notes

- Monospace typography dominates the entire layout, creating a technical, editorial aesthetic. All headlines, labels, and UI text use JetBrains Mono while body content uses Inter, establishing clear typographic hierarchy.
- The layout follows a 'minimal card system' approach: white cards with subtle 1px borders (--border) on a light gray background (--bg), with no shadows or heavy visual treatments. Cards are grouped by category (stories, subscription, what's hot) and separated by consistent vertical rhythm.
- The color palette is extremely restrained: green accent (#0a7a47) for CTAs and links, muted grays for secondary text, and near-black for headlines. This creates a 'terminal-inspired' design language that emphasizes content over decoration.
- Responsive strategy shifts from sidebar layout (desktop: lead story + subscription side-by-side) to stacked layout (mobile: everything flows vertically). Story cards transform from 2×2 grid to numbered list on mobile.
- The design employs a 'generous whitespace' philosophy: large padding within cards (px-6 py-[26px]), consistent gaps between sections (mt-11), and breathing room around all content. This spaciousness contrasts with the density of the information itself.

## Surfaces

### Solid surfaces

| Surface | Hex | Purpose | Use for |
|---|---|---|---|
| Paper Surface | `#FFFFFF` | Bright white background used across card and article elements, providing clean contrast for content and form surfaces. | Rounded article cards; Form containers; Content panels |
| Page Background | `#F4F7F5` | Soft off-white ground applied to the page body, creating a subtle neutral canvas that sits behind all content layers. | Page backdrop; Overall layout base; Space between sections |
| Accent Success | `#0A7A47` | Deep green accent surface used sparingly on interactive elements, signaling success states and primary call-to-action focus. | Inline action buttons; Success indicators; Primary interactive links |

### Gradients

_Not detected._

## Elevation

### Shadows

| Level | Type | CSS | Use for |
|---|---|---|---|
| Hover Card Shadow | drop | `0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -2px rgba(0, 0, 0, 0.1)` | Card hover effects |

### Borders

| Colour | Width | Style |
|---|---|---|
| `#DCE5E0` | 1px | solid |
| `#AFC0B6` | 1px | dashed |
| `#DCE5E0` | 1px | dashed |
| `#6C8176` | 1px | solid |

## Interactions

- **Patterns:** sticky header

### Animations

#### wordmark-blink

Cursor-like blinking animation for the logo wordmark accent, 1.06s step-end infinite cycle

```css
@keyframes wordmark-blink{0%,49%{opacity:1}50%,to{opacity:0}}
```

#### fade-in

Simple opacity fade-in from 0 to 1 for element reveals

```css
@keyframes fade-in{0%{opacity:0}to{opacity:1}}
```

#### scale-in

Combined opacity and scale animation for element entry

```css
@keyframes scale-in{0%{opacity:0;transform:scale(.95)}to{opacity:1;transform:scale(1)}}
```

#### shake

Horizontal shake animation for form validation error feedback

```css
@keyframes shake{0%,to{transform:translate(0)}10%,30%,50%,70%,90%{transform:translate(-4px)}20%,40%,60%,80%{transform:translate(4px)}}
```

#### global-transition

Default transition applied to interactive elements for smooth color state changes

```css
transition: color, background-color, border-color, outline-color, text-decoration-color, fill, stroke 0.15s cubic-bezier(0.4, 0, 0.2, 1)
```

#### pulse

Pulsing opacity animation for loading states, 2s cubic-bezier infinite

```css
@keyframes pulse{50%{opacity:.5}}
```

#### spin

Continuous 360-degree rotation for loading spinners, 1s linear infinite

```css
@keyframes spin{to{transform:rotate(1turn)}}
```

### Notes

- The design system uses a strict 3px border-radius token (--radius) across all interactive elements including buttons, cards, and form inputs, creating a consistently subtle roundness.
- Typography hierarchy is enforced through a dual-font system: JetBrains Mono for all UI elements, labels, and headlines, while Inter handles body copy - reinforcing the technical/fintech aesthetic.
- Color interaction states are systematically derived from CSS variables (--accent to --accent-hover) enabling easy dark mode support with the documented [data-theme=dark] pattern.

## Buttons and links

### subscribe → (Primary CTA)

Main call-to-action in the navigation bar for newsletter subscription

- **Radius:** rounded-none
- **Sizes:** Default: JetBrains Mono 15px, padding 12px 14px; Mobile: JetBrains Mono 15px, padding 12px 14px; Small Breakpoint: JetBrains Mono 14px, padding 12px 16px

| State | Background | Text | Border | Opacity | Cursor |
|---|---|---|---|---|---|
| Default | #0A7A47 | #FFFFFF | — | — | — |
| Hover | #086339 | #FFFFFF | — | — | — |
| Disabled | #0A7A47 | #FFFFFF | — | 0.5 | not-allowed |

### Subscribe → (Form Submit)

Full-width submit button in the email subscription form

- **Radius:** rounded-sm
- **Sizes:** Default: JetBrains Mono 16px, padding 14px 32px

| State | Background | Text | Border | Opacity | Cursor |
|---|---|---|---|---|---|
| Default | #0A7A47 | #FFFFFF | — | — | — |
| Hover | #086339 | #FFFFFF | — | — | — |
| Disabled | #0A7A47 | #FFFFFF | — | 0.5 | not-allowed |

- **Links:** text-decoration: underline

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
| Card Header Divider | `#DCE5E0` | 1px | solid | Below story card header sections; Between subscribe card header and form |
| List Item Divider | `#DCE5E0` | 1px | solid | Between What's Hot items; Between mobile story list items |
| Section Divider (Dashed) | `#AFC0B6` | 1px | dashed | Did You Know section border; Tomorrow's issue teaser border |
| Date Meta Divider | `#DCE5E0` | 1px | dashed | Below page date and issue count information |

## Data display

### Charts

_Not detected._

### Tables

_Not detected._

### Tiles

**Story Card** — News article card with header metadata bar containing story number and source link, followed by headline and body text. Cards use white surface background with 1px border.

Use for:
- Displaying individual news stories in the newsletter
- Lead story presentation with full content
- Secondary stories in grid layout

**What's Hot Item** — Compact list item with country flag emoji, company name with category badge, brief description, and read more link. Used for quick news highlights.

Use for:
- Brief news highlights and updates
- Company announcements with geographic context
- Quick-scan content sections

## Icons

_Not detected._

## Page sections

### Navigation

- **Layout:** Horizontal split - logo left, links + CTA right

- logo: SVG logo reading '/thepaymentsnerd' with green accent square, monospace style
- navigation: Text links for 'archive', 'method', 'about' in muted gray monospace font
- button: Green CTA button with white text reading 'subscribe →', rounded corners

### Top Info Bar

- **Layout:** Horizontal flex with metadata badges

- badge: Green dot indicator with text '● wed 16 dec 2026' in monospace
- badge: Metadata badges showing '5 stories', 'sources linked', '526 issues' in muted monospace

### Hero / Intro

- **Layout:** Split - left headline/description, right subscribe card
- **Headline:** five critical payments insights. zero noise. daily.
- **Subheadline:** EU payment rules and the Bank of England's stablecoin framework put fraud liability, customer protection and issuer obligations at the center of payments.

- button: Light text badge reading 'subscribe - free' in monospace
- button: Gray pill badge reading 'weekday mornings' in monospace

### Lead Story

- **Layout:** Card with header and content area
- **Headline:** European Parliament Approves Payment Rules Addressing Fraud and Hidden Fees

- card: White card with subtle border, monospace label 'story 01/05 · lead' at top
- button: Green text link reading 'src: European Parliament ↗' right-aligned in header
- button: Green underlined link reading 'read the source ↗' at bottom of card

### Subscription Form

- **Layout:** Card sidebar - stacked form elements
- **Headline:** Five critical payments insights. Zero noise. Daily.
- **Subheadline:** The 5-minute briefing for payments professionals you need to know what happened, what it means, and what to do about it, before their 9am.

- card: White card with border, labeled 'subscribe · free' and 'weekday mornings' badges in header
- form: Email input field with placeholder 'you@company.com' in monospace
- button: Full-width green button with white text reading 'Subscribe →', rounded corners

### Also Worth Knowing

- **Layout:** Grid 2×2 (desktop) / stacked list (mobile)
- **Headline:** also worth knowing
- **Subheadline:** 4 more · 02–05

- card: Story 02/05: White card with border, monospace headline, source link 'src: Bank of England ↗'
- card: Story 03/05: White card with border, monospace headline, source link 'src: Finextra ↗'
- card: Story 04/05: White card with border, monospace headline, source link 'src: New York Attorney General ↗'
- card: Story 05/05: White card with border, monospace headline, source link 'src: PYMNTS ↗'

### Did You Know

- **Layout:** Callout box
- **Headline:** did you know

- card: Light beige/cream background box with dashed border, containing historical note text with inline green link

### What's Hot

- **Layout:** Stacked list of items
- **Headline:** what's hot

- card: White card with border containing 4 list items, each with country flag emoji, company name, tag (fundraising/M&A/etc)
- button: Green text links reading 'read more ↗' repeated for each item (4 total)

### Tomorrow's Issue Teaser

- **Layout:** Callout box
- **Headline:** tomorrow's issue drops thursday.
- **Subheadline:** morning drop. be three steps ahead. one email. five stories. zero filler.

- card: Light gray box with dashed border, bold headline and body text in monospace

### Footer

- **Layout:** Grid 4-column (desktop) / 2-column (mobile) with logo on top
- **Subheadline:** Five critical payments insights. Zero noise. Daily. Made for the payments community.

- logo: SVG logo repeat of '/thepaymentsnerd' at top of footer
- navigation: Four link columns: 'read' (latest issue, archive, subscribe), 'company' (about, the system, advertise), 'legal' (privacy, terms, cookies)
- divider: Top border line separating footer from content

## Assets

### Logos

| Role | Format | Description | URL |
|---|---|---|---|
| Favicon | ICO | Favicon | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/ea1be014-01b8-4394-97a4-51e05eb31e81/site-assets/logos/favicon.ico?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvZWExYmUwMTQtMDFiOC00Mzk0LTk3YTQtNTFlMDVlYjMxZTgxL3NpdGUtYXNzZXRzL2xvZ29zL2Zhdmljb24uaWNvIiwic2NvcGUiOiJkb3dubG9hZCIsImlhdCI6MTc5NzQ1NzYxNywiZXhwIjoxODAwMDQ5NjE3fQ.PdtWu0UKfQfMTlRZ0nD14Q53tD0mH6uNbc6zQE2sCA0 |
| Favicon | SVG | Vector Favicon | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/ea1be014-01b8-4394-97a4-51e05eb31e81/site-assets/logos/favicon.svg?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvZWExYmUwMTQtMDFiOC00Mzk0LTk3YTQtNTFlMDVlYjMxZTgxL3NpdGUtYXNzZXRzL2xvZ29zL2Zhdmljb24uc3ZnIiwic2NvcGUiOiJkb3dubG9hZCIsImlhdCI6MTc5NzQ1NzYxNywiZXhwIjoxODAwMDQ5NjE3fQ.z201s3BEKA9QY7kFJM7lf9ewDsYdeHbYJOQsF4bHBd4 |
| Favicon | PNG | 96x96 Favicon | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/ea1be014-01b8-4394-97a4-51e05eb31e81/site-assets/logos/favicon.png?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvZWExYmUwMTQtMDFiOC00Mzk0LTk3YTQtNTFlMDVlYjMxZTgxL3NpdGUtYXNzZXRzL2xvZ29zL2Zhdmljb24ucG5nIiwic2NvcGUiOiJkb3dubG9hZCIsImlhdCI6MTc5NzQ1NzYxNywiZXhwIjoxODAwMDQ5NjE3fQ.UIuE4vEzJ8vCGrP3k6z-dCYo4gsaRlMUG8aWnwicxUI |
| Favicon | PNG | Apple Touch Icon | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/ea1be014-01b8-4394-97a4-51e05eb31e81/site-assets/logos/favicon-2.png?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvZWExYmUwMTQtMDFiOC00Mzk0LTk3YTQtNTFlMDVlYjMxZTgxL3NpdGUtYXNzZXRzL2xvZ29zL2Zhdmljb24tMi5wbmciLCJzY29wZSI6ImRvd25sb2FkIiwiaWF0IjoxNzk3NDU3NjE3LCJleHAiOjE4MDAwNDk2MTd9.4c8JYpfDIZPidjZJFC2GKN8ZFDILRtnj_DwygDWqSrs |
| Primary | SVG | The Payments Nerd Primary Logo | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/ea1be014-01b8-4394-97a4-51e05eb31e81/site-assets/logos/primary-inline.svg?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvZWExYmUwMTQtMDFiOC00Mzk0LTk3YTQtNTFlMDVlYjMxZTgxL3NpdGUtYXNzZXRzL2xvZ29zL3ByaW1hcnktaW5saW5lLnN2ZyIsInNjb3BlIjoiZG93bmxvYWQiLCJpYXQiOjE3OTc0NTc1OTUsImV4cCI6MTgwMDA0OTU5NX0.FEkR883RGUBo4pXGmwSmK5g3il_mGginwHCD4nsDnjc |
| Primary Logo | SVG | Main site logo with wordmark 'The Payments Nerd' and animated cursor | — |
| Favicon - ICO | ICO | Browser tab icon 16x16 | /favicon.ico |
| Favicon - SVG | SVG | Scalable browser tab icon | /icon.svg |
| Favicon - PNG 96 | PNG | 96x96 pixel PNG favicon | /favicon-96x96.png |
| Apple Touch Icon | PNG | 180x180 pixel icon for iOS home screen | /apple-touch-icon.png |

### Media

| Name | Type | Used in | URL |
|---|---|---|---|
| Open Graph Image | image | Meta og:image — social share preview. | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/ea1be014-01b8-4394-97a4-51e05eb31e81/site-assets/media/image/open-graph-image.png?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvZWExYmUwMTQtMDFiOC00Mzk0LTk3YTQtNTFlMDVlYjMxZTgxL3NpdGUtYXNzZXRzL21lZGlhL2ltYWdlL29wZW4tZ3JhcGgtaW1hZ2UucG5nIiwic2NvcGUiOiJkb3dubG9hZCIsImlhdCI6MTc5NzQ1NzYxNywiZXhwIjoxODAwMDQ5NjE3fQ.EwKWmlk19-BgcSzf5vVtiFqtteu2UmdGBMiuYsZKLNs |
| European Parliament Press Release | image | Linked PDF document for the European Parliament press release source. | https://sb.engine.thetaste.ai/storage/v1/object/sign/artifacts/ea1be014-01b8-4394-97a4-51e05eb31e81/site-assets/media/image/european-parliament-press-release.pdf?token=eyJraWQiOiIyZjBjNGZkZi0yZjFjLTRhZDUtYjU2MS0yODQ1OWYxNzU3YTAiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJhcnRpZmFjdHMvZWExYmUwMTQtMDFiOC00Mzk0LTk3YTQtNTFlMDVlYjMxZTgxL3NpdGUtYXNzZXRzL21lZGlhL2ltYWdlL2V1cm9wZWFuLXBhcmxpYW1lbnQtcHJlc3MtcmVsZWFzZS5wZGYiLCJzY29wZSI6ImRvd25sb2FkIiwiaWF0IjoxNzk3NDU3NjE3LCJleHAiOjE4MDAwNDk2MTd9.PENCPtQqFYGMbnVwvBLZzYpSDXVMpnIC06gFlaiTgT4 |

## Brand assets

_Not detected._
