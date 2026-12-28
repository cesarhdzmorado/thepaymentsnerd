# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Automated AI-powered newsletter platform for payments industry news. Two codebases:
- **Python AI Agent** (`/ai`) — LangChain + GPT-4o discovers, analyzes, and generates newsletter content from RSS feeds and web sources
- **Next.js Web App** (`/web`) — frontend, API routes, email delivery, subscriber management

Live site: https://thepaymentsnerd.co

## Commands

All web commands run from `web/`:

```bash
npm run dev              # Dev server at localhost:3000
npm run build            # Production build
npm run lint             # ESLint (next/core-web-vitals + next/typescript)
npm test                 # Vitest (run once)
npm run email:preview    # Preview email template in browser
npm run email:test       # Send test email via Resend
npm run publish          # Commit and push newsletter.json
```

AI agent (from repo root):

```bash
cd ai && source .venv/bin/activate
python -m ai.src.main   # Generate newsletter -> web/public/newsletter.json
```

## Architecture

### Daily Pipeline (GitHub Actions at 08:30 UTC)
1. Python AI agent generates `web/public/newsletter.json`
2. Bot commits and pushes to main
3. `scripts/syncToSupabase.js` syncs content to Supabase `newsletters` table
4. Vercel deploy hook triggered
5. `/api/send-daily` sends emails to active subscribers (weekdays only)

There are also `send_analysis.yml` and `weekly_recap.yml` workflows.

### Key Directories
- `ai/config.yml` — RSS feeds, search sources, industry trends (weights, signals, companies)
- `ai/src/main.py` — Agent orchestration (Researcher -> Writer -> Editor)
- `web/app/api/` — API routes: subscribe, confirm, unsubscribe, send-daily, send-analysis, search, share-card, test-email, webhooks/resend
- `web/emails/` — React Email templates
- `web/lib/` — Supabase clients, email token utils, referrals, animationConfig
- `web/hooks/` — Custom React hooks (useInView for IntersectionObserver viewport detection)
- `web/components/` — React components
- `web/components/home/` — Homepage sections (HomeSections, HeroAnimations) and their tests
- `web/components/trends/`, `web/app/trends/` — Trend index and dossiers, built from `ai/config.yml` and `ai/calendar.yml`
- `web/lib/trends.ts` — Deterministic trend tagging, coverage stats and archive search (no model calls). Aliases live in `trendRules.ts`, YAML reads in `trendSources.ts`, archive loading and caching in `trendArchive.ts`
- `web/components/share/`, `web/app/share/` — Share card studio. `web/lib/shareCopy.ts` is pure (parameters, URLs, X posts, line breaking), `shareData.ts` loads records, `shareCards.tsx` draws them, `shareStudio.ts` holds the studio's state rules
- `web/scripts/` — Helper scripts (syncToSupabase, previewEmail, sendTestEmail)

### Database (Supabase/PostgreSQL)
- `subscribers` table: email, status (pending/active/unsubscribed), referral tracking. RLS enabled — use `supabaseAdmin.ts` (service role) for server-side writes, `supabaseClient.ts` (anon) for client-side reads.
- `newsletters` table: publication_date (unique), content (JSONB), sent_at.

## Important Gotchas

- **`.env` lives at repo root**, not in `/web`. Both Next.js and Python (via python-dotenv) read from there.
- **Homepage ISR cache is 15 minutes** (`revalidate = 900`). New content won't appear instantly.
- **`?local=true` query param** loads homepage from `public/newsletter.json` instead of Supabase — useful for local dev.
- **Chroma/SQLite hack**: `ai/src/main.py` replaces sqlite3 with pysqlite3 at import time. Don't remove it.
- **Trend slugs come from trend names**: renaming a `current_trends` entry in `ai/config.yml` changes its `/trends/[slug]` URL. Add a redirect in `web/next.config.ts` and move its key in `web/lib/trendRules.ts`.
- **Trend copy is public**: `/trends/[slug]` shows `public_summary` / `public_watch_for` from `ai/config.yml` (timeless, reader-facing; agents never see them). A trend without them falls back to `description` / `watch_for`, minus sentences that read as instructions to the agents. Calendar `notes` are never shown.
- **`ai/*.yml` ships with the web functions** through `outputFileTracingIncludes` in `web/next.config.ts`. A new route that loads trends must be added there, including `/api/send-daily` and `/api/test-email`.
- **Email tokens**: HMAC-SHA256 with `SUBSCRIBE_TOKEN_SECRET`. Confirmation expires in 48h, unsubscribe in 1 year.
- **Search rate limit**: `/api/search` allows 60 requests per minute per IP (`web/lib/rateLimit.ts`, in-memory per instance). It answers 503 `no-store`, never an empty cacheable list, when `ai/config.yml` cannot be read.
- **Share cards draw stored records only**: `/api/share-card` never renders text from the URL, answers 400 to any parameter a card does not take, and allows 30 requests per minute per IP. Colours come from `web/lib/consolePalette.ts`, which must match `globals.css`.
- **X counts characters its own way**: `xPostLength` (`web/lib/shareCopy.ts`) counts any link as 23, including a bare name such as `Cars.com`, and `…`, `€` and emoji as 2. Use it, not `.length`, for anything that must fit in a post.
- **Subscriber `source`**: `utm_source` / `utm_campaign` on the page the visitor subscribes from replace the form's own source (`x:share_story`, `utm:<source>:<campaign>`), see `web/lib/attribution.ts`.
- **Subscribe rate limit**: `/api/subscribe` enforces 5 requests per 15 min per IP (in-memory store, resets on cold start), plus a durable per-address cap of 1 email per 10 min and 3 per day via the `claim_subscribe_email_slot` Postgres function (`db/migrations/add_subscribe_email_throttle.sql`). Optional Turnstile when `TURNSTILE_SECRET_KEY` is set.
- **Confirmation is two-step**: `GET /api/confirm` only redirects to `/confirm`; the page POSTs to activate. Never activate on GET — email scanners pre-fetch links.
- **Fail-closed auth**: cron routes use `isCronAuthorized` (`web/lib/cronAuth.ts`); the Resend webhook requires a Svix signature (`RESEND_WEBHOOK_SECRET`).

## Code Conventions

- Next.js 15 App Router with React 19. Server Components by default; `"use client"` only when needed.
- Tailwind CSS v4 with custom CSS variables in `globals.css`. Dark mode via `prefers-color-scheme`.
- API routes return `{ ok: true/false, ... }` pattern with `NextResponse.json()`.
- TypeScript with explicit interfaces. Named exports for components, default exports for pages.
- Python uses type hints, docstrings, and environment variables via python-dotenv.
- Commit messages follow conventional commits: `feat(scope): description`, `fix(scope): description`.

## Detailed Documentation

See `docs/` for SETUP, ARCHITECTURE, EMAIL_SYSTEM, DEPLOYMENT, and CONTRIBUTING guides. See `DESIGN.md` for the visual identity and design system (colors, typography, spacing, components).
