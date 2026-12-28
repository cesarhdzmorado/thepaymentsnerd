# Design System

Source of truth for /thepaymentsnerd visual identity. Console brand kit v1.

## Brand

**Name:** /thepaymentsnerd
**Wordmark:** JetBrains Mono wordmark. The slash and the cursor are accent. The letterforms are `currentColor`, so one SVG works on dark and light.
**Tagline:** Five critical payments insights. Zero noise. Daily.
**Aesthetic:** A dark terminal for payments news. Flat surfaces, 3px radius, hairline borders, mono for headlines and labels, Inter for body. Dark is the default. Light follows `prefers-color-scheme: light`.

## Color

Dark is the default on `:root`. The light values apply under `@media (prefers-color-scheme: light)` and under `[data-theme="light"]`.

| Token | Dark | Light | Use |
|-------|------|-------|-----|
| `--bg` | `#0A0F0D` | `#F4F7F5` | Page background |
| `--surface` | `#101915` | `#FFFFFF` | Panels |
| `--surface-raised` | `#16221C` | `#EAF0EC` | Raised fills |
| `--border` | `#1E2C25` | `#DCE5E0` | Hairlines |
| `--border-strong` | `#2C4237` | `#AFC0B6` | Strong rules, secondary buttons |
| `--border-input` | `#5B776A` | `#6C8176` | Field borders |
| `--text-strong` | `#F1F8F4` | `#0A0F0D` | Headlines |
| `--text` | `#D6E3DB` | `#1A2620` | Default text |
| `--text-soft` | `#B3C4BA` | `#3A4A42` | Body copy |
| `--muted` | `#7C968A` | `#55695F` | Meta, labels |
| `--accent` | `#3DF28F` | `#0A7A47` | Slash, cursor, primary button, story index |
| `--accent-hover` | `#7DF9B5` | `#086339` | Accent hover |
| `--accent-ink` | `#04110A` | `#FFFFFF` | Text on accent |
| `--link` | `#3DF28F` | `#0A7A47` | Links |
| `--focus` | `#3DF28F` | `#0A7A47` | Focus ring |
| `--warning` | `#FFB224` | `#8A5A00` | Warning tags |
| `--error` | `#FF6B6B` | `#B42318` | Errors |
| `--selection` | `rgba(61, 242, 143, 0.28)` | `rgba(10, 122, 71, 0.2)` | Text selection |
| `--scrim` | `rgba(4, 8, 6, 0.78)` | `rgba(10, 15, 13, 0.5)` | Page behind a dialog |

Viewport `themeColor` is `#0A0F0D` by default and `#F4F7F5` when the system prefers light.

Focus is `2px solid var(--focus)` with a `2px` offset. Do not use blue or indigo outlines.

Pages that have not been redrawn still reference `--paper`, `--ink`, `--rule`, and `--background`. Those names alias the Console tokens.

## Type

| Family | Variable | Use |
|--------|----------|-----|
| Inter | `--font-inter` | Body, dek |
| JetBrains Mono | `--font-jetbrains` | Headlines, labels, UI, nav, the wordmark |

Loaded with `next/font` (`display: swap`). Mono weights are 400, 500, and 700. Tailwind `font-mono` reads `--font-jetbrains`.

| Level | Size / line-height | Tracking |
|-------|--------------------|----------|
| Display | 44px / 1.12, 30px below 640px | -0.04em |
| H1 | 30px / 1.2, 22px on small screens | -0.03em |
| H2 | 18px / 1.35, 17px on small screens | -0.02em |
| Dek | 18px / 1.6, 16px on small screens | |
| Body | 17px / 1.65, 16px on small screens | |
| Label | 13px / 1.4, 12px on small screens. Never below 12px. Lowercase. Tracking 0.01em. | |
| Meta | 12px / 1.4 | |
| UI | 14px, 15px on small screens | |

`.label-mono` is lowercase. It is not uppercase and it does not use wide tracking.

## Components

**Nav.** Height 68px on desktop, 60px on mobile. Wordmark on the left. `trends`, `archive`, `method`, and `about` hide below 768px; the footer carries `trends` and `archive` there. Subscribe is an accent button.

**Panels.** Surface fill, 1px border, 3px radius. A mono meta row names the story index and the source. The lead headline is mono. Body copy is Inter.

**Home (Console v2).** A boot sequence plays once per issue per browser (`?boot` replays it, `?noboot` skips it, reduced motion never shows it). Status line with the `⌘K search` palette. The perspective is an editor's note: a mono label column and Inter text behind a 2px accent rule, with the opening clause in `--text-strong`. Lead and subscribe side by side (stacked below 1024px). Stories 02–05 are a list that opens in place. "Did you know" is a fact card: the year large on `--surface-raised` and sized from its own column (`cqi`, never `vw`) from 768px up, a country code chip and "years ago", then the hook, "why it still matters" and the source. When the fact has no year, the card is plain text. "What's hot" is a grid of deal cards with country codes, never flag emoji, and a ping that moves from card to card every 2.4s. A dashed strip counts down to the next weekday 08:30 UTC drop.

**Issue.** No repeated home hero. The title is the date. Prev and latest sit on one line and do not wrap at 390px. Then the perspective note, the lead panel, a compact subscribe bar, a story list with full text, the fact card and the deal cards. No boot, palette or countdown.

**Trends (`/trends`, `/trends/[slug]`).** The index is one panel of rows: name, next milestone, weekly bars, counts. The whole row is the link. A dossier runs status line, title, overview behind the 2px accent rule with "what to watch" beside it, four stat cells, the subscribe bar, then coverage next to the milestone rail, then related trends. Below 1024px the stories come first and the rail after them; the milestone in the status line links to it. The newest 20 stories carry their summary; older ones are headline rows that open in place. Weekly bars are 5px wide with a 2px gap, `--border-input` with the last four weeks in `--accent`, each scaled to its own trend, so the peak is always printed. The next milestone is the filled accent dot. Day dates count down in days; months and quarters stay approximate.

**Trend pills.** A story on home or an issue links to up to three trends it is tagged with: 12px mono in `--muted`, 1px `--border-strong`, 3px radius, `--accent` text and border on hover. The link is 44px tall on phones and 36px from 640px, taller than the pill it draws. On an issue and the lead panel pills share the source line; on home rows they sit under the headline, outside the row’s toggle. No match, no pills.

**Search palette.** ⌘K or Ctrl+K on home, trends and the archive. Page jumps first, then trends, then past stories. Matches are set in `--accent`. The result list has a fixed height, so the panel never resizes. The page behind sits under `--scrim` and does not scroll. On trends and the archive the button is also there on touch screens.

**Share studio (`/share`).** Controls and the post on the right, the card on the left in a panel; on a phone the order is controls, card, post. Choices are rows of radio buttons: `--surface` cells, the chosen one on `--surface-raised` with a 2px accent line under it. The preview frame takes the card's shape before the image arrives. Above the draft, a two-cell row sets where the link goes: `link in reply` (default, with a `Copy reply link` button under the draft) or `link in post`. The counter shows the length X gives the post, not its number of characters. Download is the accent button; the others are secondary. `Post on X` copies the card before it opens X. Feedback replaces the hint line under the buttons.

**Share card link.** `share card ↗`, 12px mono in `--muted`, 44px tall, after the source link on a story, under a fact and beside "all trends" on a dossier. Never inside a `<summary>`.

**Subscribe.** Mono field on `--bg` with `--border-input`. The primary button is accent, full width in the panel. Focus ring is 2px accent, 2px offset.

**Footer.** Wordmark, a short dek, and three mono link columns: read (which carries `share`), company, legal.

**Icons.** `web/app/favicon.ico` and `web/app/icon.svg` are the favicon. `web/public/` holds `favicon-96x96.png`, `apple-touch-icon.png`, and the 192, 512, and maskable 512 icons under the names `layout.tsx` and `manifest.ts` already use. The manifest names The Payments Nerd, uses `#0A0F0D` for theme and background, and points the maskable purpose at the maskable file.

## Email

Console v2 (`web/emails/DailyNewsletterConsoleV2.tsx`) is the default. Tables and inline styles, no images. Light body framed by a dark header and footer; the wordmark is live text with a green slash and cursor block. Order: header with date and a ping dot, "in this issue" index linking to each story, perspective behind a 2px accent rule, the five stories, the fact card, "what's hot" as a dashed deals receipt (country code chip, company, type, shortened amount, regions tally), a compact "coming up" rail of the next confirmed-first milestones, the share button, the next issue line, footer. Each story that matches a tracked trend carries up to three 12px mono pills linking to `/trends/[slug]`; a story with no match has none. The footer includes `trends`. Labels and headlines use the SF Mono, Menlo, Consolas stack; body copy uses the system sans stack. Links are `#0A7A47`. The share action is a bulletproof table button (`#0A7A47` cell, white label, 3px radius). The ping dots animate in Apple Mail only.

`DAILY_EMAIL_LAYOUT=console-v1` rolls back to the first Console email (`DailyNewsletterConsole.tsx`), `classic` to the pre-Console one.

Dark mode, including Outlook.com `[data-ogsc]` and `[data-ogsb]`:

| Role | Color |
|------|-------|
| Page | `#0A0F0D` |
| Body | `#101915` |
| Text | `#D6E3DB` |
| Headings | `#F1F8F4` |
| Links | `#3DF28F` |
| Rules | `#1E2C25` |

Section labels do not use emoji.

## Open Graph

Issue images are 1200 by 630, dark `#0A0F0D`, wordmark top left, date top right, mono headline, footer rule. Headline size is 60px up to 70 characters, 52px up to 100, and 46px after that. Satori loads `web/fonts/JetBrainsMono-Bold.ttf`. The trend cards (`web/lib/trendOg.tsx`) use the same frame and headline steps, add the weekly bars above the footer rule, and cut a name past 130 characters at a word. The default card is `web/public/og-image.png`.

## Share cards

`/api/share-card` draws a story, an issue, a trend or a "did you know" as a PNG: square 1080×1080 (default), landscape 1200×630 or portrait 1080×1350, dark (default) or light. Same frame as the Open Graph cards: wordmark top left, date top right, footer rule with the site address. All type is JetBrains Mono Bold; colour carries the hierarchy. Colours come from `web/lib/consolePalette.ts`, which a test holds to `globals.css`. The PNG wordmark is for dark; light sets it as text.

Every glyph has the same width, so lines are broken before drawing and a headline takes the largest size that fits the height left over. It is cut only when the smallest size does not fit. Cards state dates, never countdowns: a saved image does not update.

## File reference

| File | What it defines |
|------|-----------------|
| `web/app/globals.css` | Console tokens, type scale, focus, `.label-mono` |
| `web/app/layout.tsx` | Inter, JetBrains Mono (`--font-jetbrains`), viewport theme color |
| `web/components/Logo.tsx` | Inline wordmark |
| `web/components/NavigationBar.tsx` | 60/68px nav |
| `web/components/home/HomeSections.tsx` | Home and issue panels, fact card, deal cards, boot sequence |
| `web/components/home/DealsTicker.tsx`, `NextDrop.tsx`, `CommandPalette.tsx` | Deal ping, countdown, ⌘K search palette |
| `web/components/trends/` | Weekly bars, milestone rail, coverage timeline, subscribe bar, story trend pills |
| `web/components/share/`, `web/app/share/page.tsx` | Share studio, share card link |
| `web/lib/shareCards.tsx`, `web/lib/consolePalette.ts` | Share card images, Console colours for images |
| `web/lib/curiosityFact.ts`, `web/lib/deals.ts` | Fact card parsing, country codes and deal amounts (web and email) |
| `web/app/issues/[date]/page.tsx` | Issue layout |
| `web/app/issues/[date]/opengraph-image.tsx` | Issue social image |
| `web/emails/` | Daily, welcome, confirm, already subscribed, analysis |
| `web/app/manifest.ts` | Installed-app manifest |
