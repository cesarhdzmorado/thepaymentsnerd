# GitHub Actions setup for the daily newsletter

## Overview

The daily pipeline (`.github/workflows/generate_news.yml`) does not use a GitHub `schedule:` trigger, and it does not run at 05:00 UTC.

A Vercel Cron calls `GET /api/trigger-newsletter`. The schedules in `web/vercel.json` are `0 7 * * *` and `0 8 * * *` (UTC). The route dispatches `generate_news.yml` on `main` only when the hour in Europe/London is 08:00, so one of those two crons fires in GMT and the other in BST. GitHub receives that as `workflow_dispatch`. The Actions run itself starts at about **08:43 Europe/London**.

`workflow_dispatch` can also be started by hand from the Actions tab.

Production is only `https://www.thepaymentsnerd.co`. The pipeline does not call an apex host or `thepaymentsnerd.com`.

On a run that produces new copy, the workflow:

1. Generates the newsletter with the Python agent
2. Commits `web/public/newsletter.json` and pushes to `main` when the file changed
3. Installs web dependencies with `npm ci` and syncs the edition to Supabase (publication date is the current date in Europe/London)
4. POSTs the Vercel deploy hook with `curl --fail-with-body`
5. On weekdays, polls production until today's edition is actually being served, then calls `/api/send-daily`
6. Skips email on Saturday and Sunday

If generation produces the same `newsletter.json` as the commit already on `main`, the workflow stops after that step. Nothing is synced, deployed, or emailed.

---

## Required GitHub secrets

Repository secrets (Settings → Secrets and variables → Actions):

- `OPENAI_API_KEY` — newsletter generation
- `SERPER_API_KEY` — web search during generation
- `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY` — Supabase service role key
- `TPN_EVIDENCE_ARCHIVE_KEY` — encrypts private theme evidence before it is uploaded as an artefact
- `VERCEL_DEPLOY_HOOK_URL` — Vercel deploy hook
- `CRON_SECRET` — bearer token for `/api/send-daily`. Must match the Vercel `CRON_SECRET`
- `NEXT_PUBLIC_SITE_URL` — `https://www.thepaymentsnerd.co` (no trailing slash). The send step calls `${NEXT_PUBLIC_SITE_URL}/api/send-daily`

---

## Vercel environment variables

Set these on the Vercel project (Settings → Environment Variables):

```env
RESEND_API_KEY=your_resend_api_key
EMAIL_FROM=newsletter@yourdomain.com
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_ROLE_KEY=your_supabase_key
SUBSCRIBE_TOKEN_SECRET=your_token_secret
NEXT_PUBLIC_SITE_URL=https://www.thepaymentsnerd.co
CRON_SECRET=your-secure-random-token-here
GITHUB_DISPATCH_TOKEN=a_github_token_that_can_dispatch_workflows
```

`CRON_SECRET` must match in GitHub Actions and Vercel. Vercel Cron sends `Authorization: Bearer <CRON_SECRET>` to `/api/trigger-newsletter`. That route uses `GITHUB_DISPATCH_TOKEN` to dispatch the workflow. Without it, the 08:00 London invocation returns 500 and the daily run never starts.

---

## How a weekday run proceeds

```
Vercel Cron
  → GET /api/trigger-newsletter
  → workflow_dispatch of generate_news.yml (run starts ~08:43 London)
  → Python agent writes web/public/newsletter.json
  → commit and push, when the file changed
  → npm ci && node scripts/syncToSupabase.js
  → curl --fail-with-body -X POST "$VERCEL_DEPLOY_HOOK_URL"
  → poll https://www.thepaymentsnerd.co/ until today's edition is served
  → GET https://www.thepaymentsnerd.co/api/send-daily
```

The deploy check runs only after the hook accepts the request, and only on weekdays (there is no email send waiting on it at the weekend). It polls for up to 10 minutes, every 15 seconds. It succeeds when either of these is true:

- `GET /issues/<today>` returns HTTP 200 and the HTML canonical URL is `https://www.thepaymentsnerd.co/issues/<today>`
- `GET /` returns HTTP 200 and the masthead dateline is today's edition (`Edition · <Month D, YYYY>`)

`<today>` is the current date in Europe/London (`YYYY-MM-DD`), which is the same date `syncToSupabase.js` writes as `publication_date`. A timeout fails the job and does not send email.

The send step runs only on `main`, on a weekday, after that check has succeeded:

```bash
curl -X GET \
  -H "Authorization: Bearer ${CRON_SECRET}" \
  https://www.thepaymentsnerd.co/api/send-daily
```

A successful send is HTTP 200 and a body where `ok` is true, `accepted` equals `total`, and `failed`, `deferred`, and `unconfirmed` are all 0:

```json
{
  "ok": true,
  "campaign": "daily:2026-12-15",
  "total": 42,
  "accepted": 42,
  "acceptedNow": 42,
  "alreadyAccepted": 0,
  "failed": 0,
  "deferred": 0,
  "unconfirmed": 0
}
```

Anything else fails the send step.

---

## Testing the workflow

### Manual run

1. Actions → Daily Newsletter Pipeline → Run workflow
2. Run it on `main`
3. Read the generate, sync, deploy hook, production edition, and send steps

A manual run follows the same steps, including the production poll and, on a weekday, the subscriber send. Do not start it unless that is what you want.

### Email endpoint only

This sends the current edition to active subscribers. It does not regenerate or redeploy.

```bash
curl -X GET \
  -H "Authorization: Bearer YOUR_CRON_SECRET" \
  https://www.thepaymentsnerd.co/api/send-daily
```

---

## Troubleshooting

**401 from `/api/trigger-newsletter` or `/api/send-daily`**
`CRON_SECRET` does not match between Vercel and the caller.

**Trigger route returns 500 / daily run never appears**
`GITHUB_DISPATCH_TOKEN` is missing or cannot dispatch `generate_news.yml`.

**Deploy hook step fails**
`curl --fail-with-body` prints the response body and fails the step on a non-2xx status. Check `VERCEL_DEPLOY_HOOK_URL`.

**Production edition step times out**
After 10 minutes the live site still did not serve today's London date. The job fails before email is sent. Check the Vercel deployment and that Supabase has a `newsletters` row for that date.

**404 from the send URL**
`NEXT_PUBLIC_SITE_URL` must be `https://www.thepaymentsnerd.co`.

**No subscribers**
The `subscribers` table has no rows with `status = 'active'`. An empty active list can still be `ok: true` with `total: 0`.

**Resend errors**
Check `RESEND_API_KEY` and that `EMAIL_FROM` is authorised in Resend.
