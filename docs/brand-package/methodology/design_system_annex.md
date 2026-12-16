# The Payments Nerd — design system annex

Companion to `design_system.md`.

## Page wireframe

```text
┌──────────────────────────────────────────────────────────┐
│  /thepaymentsnerd█   archive  method  about  [subscribe→]│
└──────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────┐
│                     [HERO - Centered]                    │
│                                                          │
│         Editorial system · v2026.1.0                     │
│                                                          │
│               Autonomous by default.                     │
│            Auditable by design.                          │
│                                                          │
│    A multi-stage research and editorial system discovers│
│    payments events, resolves competing reports, selects │
│    canonical evidence, and releases only what passes    │
│    explicit controls.                                    │
└──────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────┐
│                 [OPERATING MODEL SECTION]                │
│                                                          │
│               Five bounded stages.                       │
│                                                          │
│  Agents are allowed to explore, retrieve, compare, and  │
│  draft. They are not allowed to redefine evidence...    │
│                                                          │
│  ┌────────┬────────┬────────┬────────┬────────┐          │
│  │   01   │   02   │   03   │   04   │   05   │          │
│  │        │        │        │        │        │          │
│  │Discover│ Resolve│  Rank  │Compose │Release │          │
│  │        │        │        │        │        │          │
│  │[desc]  │[desc]  │[desc]  │[desc]  │[desc]  │          │
│  │        │        │        │        │        │          │
│  │Products│Products│Products│Products│Products│          │
│  │Blocks  │Blocks  │Blocks  │Blocks  │Blocks  │          │
│  └────────┴────────┴────────┴────────┴────────┘          │
└──────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────┐
│          [THE WITNESS CONTRACT - Dark Section]           │
│                                                          │
│         Fluency never                                    │
│         outranks evidence.                               │
│                                                          │
│    01   Every story resolves to a specific article...   │
│                                                          │
│    02   Canonical sources survive writing and editing... │
│                                                          │
│    03   Candidates are checked against recent coverage...│
│                                                          │
│    04   Conflicting high-authority evidence blocks...    │
│                                                          │
│    05   Unverified caveats, generic landing pages...     │
└──────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────┐
│          [TWO COLUMN SECTION - Light Background]         │
│                                                          │
│  ┌────────────────────────┐  ┌────────────────────────┐  │
│  │ Visible assurance      │  │ Productive advantage   │  │
│  │                        │  │                        │  │
│  │ What readers should    │  │ What remains           │  │
│  │ see.                   │  │ proprietary.           │  │
│  │                        │  │                        │  │
│  │ • Direct source links  │  │ • Prompts, agent       │  │
│  │ • Clear distinctions   │  │   topology             │  │
│  │ • Public editorial     │  │ • Source-discovery maps│  │
│  │   rules                │  │ • Event fingerprints   │  │
│  │ • Versioned            │  │ • Failure data, cost   │  │
│  │   improvements         │  │   controls             │  │
│  └────────────────────────┘  └────────────────────────┘  │
└──────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────┐
│              [TECHNOLOGY STANCE SECTION]                 │
│                                                          │
│  Models change.                                          │
│  The system compounds.                                   │
│                                                          │
│  Frontier models are replaceable components. Durable    │
│  advantage comes from pigments specific memory...        │
│                                                          │
│  When the system makes a mistake, the objective is not  │
│  merely to repair the issue. The failure becomes a      │
│  regression case...                                      │
└──────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────┐
│                        [FOOTER]                          │
│                                                          │
│  /thepaymentsnerd█                                       │
│  Five critical payments insights. Zero noise.           │
│  Daily. Made for the payments community.                │
│                                                          │
│  read              company           legal               │
│  latest issue      about             privacy            │
│  archive           the system        terms              │
│  subscribe         advertise         cookies            │
│                                                          │
│  © 2024 thepaymentsnerd                                 │
└──────────────────────────────────────────────────────────┘

---VISUAL ANNOTATIONS---

NAV:
- Background: Light gray/off-white (very subtle)
- Logo: Black monospace text "/thepaymentsnerd" with green square █ cursor
- Links: "archive", "method", "about" in simple dark gray text
- Buttons/CTAs: "subscribe →" (solid teal/green button with arrow, rectangular)
- Colors observed: Teal/green accent, black text, light gray background
- Typography mood: Minimal, technical, monospace-inspired

HERO:
- Background: Light gray/off-white, clean and minimal
- Text: Large bold headline "Autonomous by default." (black) + "Auditable by design." (green)
- Small text above: "Editorial system · v2026.1.0" (gray, technical spec style)
- Description text: Gray, medium-sized paragraph
- Colors observed: Black, teal/green accent, medium gray
- Typography mood: Bold, modern, editorial. Green text creates strong contrast and emphasis

OPERATING MODEL SECTION:
- Background: White/light gray
- Layout: Section title "Five bounded stages." (bold black) with explanatory text to the right
- Component: Five-column card layout showing process flow (#01-#05)
- Cards: White/light background, minimal borders, numbered markers with connecting dots
- Each card contains: Stage name (bold), description text, "Products" label, "Blocks on" label
- Colors observed: Black text, subtle gray dividers, numbered circles
- Typography mood: Clean, structured, process-oriented

THE WITNESS CONTRACT (Dark Section):
- Background: Black or very dark charcoal
- Text: White text on dark background
- Title: "The witness contract" (small green label above)
- Main headline: "Fluency never outranks evidence." (large white bold)
- List: Numbered items 01-05 with green numbers, white description text
- Colors observed: Black background, white text, green accent numbers
- Typography mood: Bold, authoritative, high-contrast

TWO COLUMN SECTION:
- Background: Light gray/off-white
- Layout: Two equal-width columns side by side
- Left column: "Visible assurance" (green label) + "What readers should see." (black bold)
- Right column: "Productive advantage" (green label) + "What remains proprietary." (black bold)
- Lists: Simple bullet points with gray text, clean spacing
- Colors observed: Teal/green labels, black headings, gray body text
- Typography mood: Organized, transparent, editorial

TECHNOLOGY STANCE SECTION:
- Background: Light gray/off-white
- Label: "Technology stance" (green, small caps)
- Headline: "Models change. The system compounds." (black, bold, left-aligned)
- Body text: Two paragraphs of gray text on the right side, explaining technical philosophy
- Layout: Asymmetric two-column, headline on left, body text on right
- Colors observed: Green label, black headline, gray body text
- Typography mood: Thoughtful, technical, manifesto-like

FOOTER:
- Background: Light gray/off-white
- Logo: Repeated "/thepaymentsnerd█" with green cursor
- Tagline: "Five critical payments insights. Zero noise. Daily. Made for the payments community."
- Layout: Three columns - "read", "company", "legal" with links beneath each
- Links: "latest issue", "archive", "subscribe", "about", "the system", "advertise", "privacy", "terms", "cookies"
- Copyright: "© 2024 thepaymentsnerd" (small gray text)
- Colors observed: Black text, gray text, teal/green cursor accent
- Typography mood: Minimal, technical, organized
- Buttons/CTAs: All footer links are text links (no button styling)

OVERALL DESIGN:
- Aesthetic: Minimal, technical, editorial - resembles a command-line or code editor aesthetic
- Color palette: Primarily black and white with strategic teal/green accents
- Typography: Mix of bold headlines and clean sans-serif body text
- Layout: Grid-based, well-spaced, asymmetric where appropriate
- Brand identity: Technical authority, transparency, systematic thinking
```

## Icon SVGs

_Not detected._
