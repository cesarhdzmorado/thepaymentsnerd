# The Payments Nerd — design system annex

Companion to `design_system.md`.

## Page wireframe

```text
┌──────────────────────────────────────────────────────────┐
│  /thepaymentsnerd█          archive method about subscribe│
└──────────────────────────────────────────────────────────┘
┌──────────────────────────────────────────────────────────┐
│                                                           │
│  Editorial system · v2026.1.0                             │
│                                                           │
│  Autonomous by                                            │
│  default.                                                 │
│  Auditable by design.                                     │
│                                                           │
│  A multi-stage research and editorial system discovers    │
│  payments events, resolves competing reports, selects     │
│  canonical evidence, and releases only what passes        │
│  explicit controls.                                       │
│                                                           │
└──────────────────────────────────────────────────────────┘
┌──────────────────────────────────────────────────────────┐
│  Operating model                                          │
│                                                           │
│  Five bounded stages.                                     │
│                                                           │
│  Agents are allowed to explore, retrieve, compare, and    │
│  draft. They are not allowed to redefine evidence...      │
├───────┬───────┬───────┬───────┬───────┐                  │
│ #1    │ #2    │ #3    │ #4    │ #5    │                  │
│       │       │       │       │       │                  │
│Discover│Resolve│ Rank  │Compose│Release│                  │
│       │       │       │       │       │                  │
│[...]  │[...]  │[...]  │[...]  │[...]  │                  │
│       │       │       │       │       │                  │
│Products│Products│Products│Products│Products│                │
│Candidate│Event  │Source │Source-│Release│                 │
│evidence│dealers│bound  │bound  │record │                 │
│       │       │rules  │copy   │       │                  │
│Blocks on│Blocks on│Blocks on│Blocks on│Blocks on│            │
│[...]  │[...]  │[...]  │[...]  │[...]  │                  │
└───────┴───────┴───────┴───────┴───────┘                  │
└──────────────────────────────────────────────────────────┘
┌──────────────────────────────────────────────────────────┐
│ ┌──────────────────────┬─────────────────────────────┐   │
│ │ The ultimate conflict│         #1 [...]            │   │
│ │                      │         #2 [...]            │   │
│ │ Fluency never        │         #3 [...]            │   │
│ │ outranks evidence.   │         #4 [...]            │   │
│ │                      │         #5 [...]            │   │
│ └──────────────────────┴─────────────────────────────┘   │
└──────────────────────────────────────────────────────────┘
┌──────────────────────────────────────────────────────────┐
│  Visible assurance          Productive advantage          │
│                                                           │
│  What readers should see.   What remains proprietary.     │
│                                                           │
│  - Direct source links and permanent issue URLs           │
│  - Clear distinctions between fact and interpretation     │
│  - Public editorial rules and correction channels         │
│  - Versioned improvements to the publication system       │
│                                                           │
│  - Prompts, agent topology, and model-routing policy      │
│  - Source-discovery maps, rankings, weights, thresholds   │
│  - Event fingerprints, evaluation sets, regression futures│
│  - Failure data, cost controls, internal telemetry        │
└──────────────────────────────────────────────────────────┘
┌──────────────────────────────────────────────────────────┐
│  Technology stance                                        │
│                                                           │
│  Models change.                                           │
│  The system                                               │
│  compounds.                                               │
│                                                           │
│  Frontier models are replaceable components. Durable      │
│  advantage comes from pigments specific memory: entities, │
│  events, source performance, editorial failures,          │
│  corrections, and tests accumulated across every edition. │
│                                                           │
│  When the system makes a mistake, the objective is not    │
│  merely to repair the issue. The failure becomes a        │
│  regression case so the same class of defect is harder to │
│  publish again.                                           │
└──────────────────────────────────────────────────────────┘
┌──────────────────────────────────────────────────────────┐
│  /thepaymentsnerd█                                        │
│                                                           │
│  Five critical payments insights. Zero noise.             │
│  Daily. Made for the payments community.                  │
│                                                           │
│  read              company           legal                │
│  latest issue      about             privacy              │
│  archive           the system        terms                │
│  subscribe         advertise         cookies              │
│                                                           │
│  © 2026 thepaymentsnerd                                   │
└──────────────────────────────────────────────────────────┘

---VISUAL ANNOTATIONS---

NAV:
- Background: Light gray/off-white
- Logo: Black monospace text "/thepaymentsnerd" with teal/green square block
- Links: Black text, minimal style
- Buttons/CTAs: "subscribe" (solid teal/green button, white text)
- Colors: Teal green accent, black text, light background
- Typography: Clean, modern sans-serif

HERO:
- Background: Light gray/off-white
- Headline: Large black sans-serif "Autonomous by default." + teal/green "Auditable by design."
- Typography: Bold for headline, regular weight for body
- Colors: Black, teal/green accent
- Editorial metadata in small gray text
- Body copy in dark gray, medium weight

FIVE STAGES SECTION:
- Background: White/light gray
- Layout: Five-column grid with numbered cards (#1-#5)
- Cards: Light background, subtle borders
- Typography: Black headlines, gray body text
- Stage labels: Discover, Resolve, Rank, Compose, Release
- Each card has Products/Blocks subsections
- Colors: Black headings, gray text, minimal teal accents
- Right-side text in gray explaining agent limitations

FLUENCY SECTION:
- Background: Black/very dark gray
- Layout: Two-column split
- Left: White text headline "Fluency never outranks evidence."
- Right: Five numbered points (#1-#5) in white/light gray text
- Typography: Light text on dark, high contrast
- Label "The ultimate conflict" in small green text
- Colors: White text, teal/green numbering, black background

TWO-COLUMN INFO SECTION:
- Background: Light gray
- Layout: Two-column split
- Left column: "Visible assurance" / "What readers should see."
- Right column: "Productive advantage" / "What remains proprietary."
- Typography: Teal/green labels, black headlines, gray bullet lists
- Colors: Green section labels, black text, light background
- Clean horizontal divider lines under headlines

TECHNOLOGY SECTION:
- Background: White/light gray
- Layout: Left headline, right body text
- Label "Technology stance" in teal/green
- Headline: "Models change. The system compounds." in large black text
- Body: Two paragraphs of gray text
- Typography: Bold headline, regular body
- Colors: Teal label, black headline, gray body text

FOOTER:
- Background: Light gray
- Logo: Repeated "/thepaymentsnerd█" with teal block
- Tagline: "Five critical payments insights. Zero noise."
- Layout: Three-column link grid (read, company, legal)
- Links: Black text, minimal underlines
- Copyright: Small gray text "© 2026 thepaymentsnerd"
- Colors: Black text, teal accent, light background
- Typography: Monospace for logo, sans-serif for links

OVERALL DESIGN:
- Minimal, editorial-focused design
- Primary colors: Teal/green accent (#2D7A6C approx), black text, light gray backgrounds
- One dramatic dark section for contrast
- Clean typography hierarchy
- No buttons/CTAs except "subscribe" in nav
- Generous whitespace
- Professional, tech-forward aesthetic
```

## Icon SVGs

_Not detected._
