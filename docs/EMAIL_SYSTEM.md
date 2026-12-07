# Email System & Deliverability

Complete guide to email delivery, authentication, and compliance for The Payments Nerd newsletter.

## Overview

The newsletter uses **Resend** as the email service provider with custom domain authentication (`thepaymentsnerd.co`). The system implements industry-standard email authentication protocols (SPF, DKIM, DMARC) to ensure high deliverability, especially for strict providers like Apple iCloud Mail.

## Email Architecture

### Components

1. **Email Service:** Resend API
2. **Sending Domain:** `newsletter@thepaymentsnerd.co`
3. **Template Engine:** React Email components
4. **Delivery Trigger:** Vercel cron (daily at 7 AM UTC)
5. **Subscriber Database:** Supabase (PostgreSQL)
6. **Bounce Handling:** Resend webhooks

### Email Flow

```
Vercel Cron (7 AM UTC)
    ↓
/api/send-daily endpoint
    ↓
Fetch active subscribers from Supabase
    ↓
Atomically claim campaign + recipient in email_deliveries
    ↓
Render React Email template
    ↓
Send via Resend API with a stable idempotency key
    ↓
Record Resend acceptance in email_deliveries
    ↓
Webhooks report delivery, bounces and complaints
```

## Idempotent Campaign Delivery

Daily, weekly-recap and analysis sends use the private `email_deliveries` ledger defined in `db/migrations/20261206_email_delivery_ledger.sql`.

- The campaign key plus the subscriber UUID is the primary key. The table never stores the address.
- `email_campaigns` stores an immutable content hash and the first generated subject. A retry reuses that subject; changing content under the same campaign key fails closed instead of splitting recipients across versions.
- Unsubscribe tokens use the campaign date as their fixed issuance time, so personalized HTML is stable across retries.
- `claim_email_delivery` atomically gives one request a 15-minute sending lease. Overlapping requests see `busy` and do not send.
- An `accepted` row is permanent. Later reruns skip that campaign-recipient pair, including reruns after Resend's 24-hour idempotency window.
- Each provider request also carries a stable Resend idempotency key. This closes the gap when Resend accepts a message but the API loses the response or cannot record it immediately.
- A failed attempt is retryable. A stale `sending` lease is retryable after 15 minutes.

The API reports **acceptance**, not delivery. A Resend email ID proves that the provider accepted the request; delivery is only known later from webhook events. HTTP 200 means every active recipient is durably recorded as accepted. Any failed, busy or unconfirmed recipient returns HTTP 502 with `Retry-After: 900`, and GitHub Actions fails visibly.

Apply the migration before deploying the routes. It is additive and idempotent. Both tables and all four RPC functions are available only to `service_role`; RLS is enabled with no client policies.

## Email Authentication Setup

To ensure deliverability (especially for Apple iCloud), you must configure email authentication.

### Required DNS Records

Add these records to your domain's DNS settings:

#### 1. SPF Record (Sender Policy Framework)

Validates that emails are sent from authorized servers.

```
Type: TXT
Name: @ (or root domain)
Value: v=spf1 include:_spf.resend.com ~all
TTL: 3600
```

#### 2. DKIM Record (DomainKeys Identified Mail)

Provides cryptographic authentication.

```
Type: TXT
Name: resend._domainkey
Value: [Provided by Resend - long cryptographic key]
TTL: 3600
```

**To get your DKIM key:**
1. Log into [Resend Dashboard](https://resend.com/domains)
2. Add or select `thepaymentsnerd.co`
3. Copy the DKIM value provided

#### 3. DMARC Record (Domain-based Message Authentication)

**Required for Apple iCloud delivery.**

```
Type: TXT
Name: _dmarc
Value: v=DMARC1; p=none; rua=mailto:newsletter@thepaymentsnerd.co; ruf=mailto:newsletter@thepaymentsnerd.co; fo=1
TTL: 3600
```

**DMARC Policy Levels:**
- `p=none` - Monitor only (recommended to start)
- `p=quarantine` - Send failing emails to spam
- `p=reject` - Reject failing emails entirely

**Best Practice:** Start with `p=none` and monitor DMARC reports for 1-2 weeks before upgrading to `p=quarantine` or `p=reject`.

#### 4. MX Record (for bounce handling)

```
Type: MX
Name: @ (or root domain)
Value: feedback-smtp.resend.com
Priority: 10
TTL: 3600
```

### Verifying DNS Configuration

After adding DNS records, verify propagation:

```bash
# Check DMARC
dig TXT _dmarc.thepaymentsnerd.co +short

# Check DKIM
dig TXT resend._domainkey.thepaymentsnerd.co +short

# Check SPF
dig TXT thepaymentsnerd.co +short

# Check MX
dig MX thepaymentsnerd.co +short
```

**Expected Results:**
- DMARC: `"v=DMARC1; p=none; ..."`
- DKIM: Long cryptographic key starting with `"k=rsa; p=..."`
- SPF: `"v=spf1 include:_spf.resend.com ~all"`
- MX: `10 feedback-smtp.resend.com.`

**DNS Propagation:** Can take up to 24 hours. Use [WhatsMyDNS](https://www.whatsmydns.net/) to check global propagation.

## Apple iCloud Compliance

Apple has strict requirements for email delivery to iCloud Mail (@icloud.com, @me.com, @mac.com).

### Requirements Checklist

| Requirement | Status | Implementation |
|------------|--------|----------------|
| **SPF Authentication** | ✅ | Configured via Resend |
| **DKIM Signature** | ✅ | Configured via Resend |
| **DMARC Policy** | ✅ | Manual DNS record |
| **DMARC Alignment** | ✅ | SPF/DKIM aligned with From: domain |
| **Opt-in Only** | ✅ | Double opt-in subscription flow |
| **Unsubscribe Link** | ✅ | List-Unsubscribe headers |
| **Consistent From** | ✅ | `newsletter@thepaymentsnerd.co` |
| **Reverse DNS** | ✅ | Managed by Resend |
| **RFC 5321/5322** | ✅ | Resend handles compliance |
| **Bounce Handling** | ✅ | Webhook integration |
| **Low Spam Rate** | ⚠️ | Monitor via Resend dashboard |

### Email Headers

The system includes all required headers for compliance:

```typescript
headers: {
  'X-Entity-Ref-ID': newsletter.publication_date,
  'List-Unsubscribe': `<https://thepaymentsnerd.co/api/unsubscribe?email=${email}&token=${token}>`,
  'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
}
```

**Header Explanations:**
- `List-Unsubscribe`: One-click unsubscribe link (required by Gmail, Apple, etc.)
- `List-Unsubscribe-Post`: Enables one-click unsubscribe in email clients
- `X-Entity-Ref-ID`: Unique identifier for tracking. It does not reach webhooks; per-edition analytics use the `newsletter_date` tag instead (see [Email Analytics](#email-analytics-email_analytics-table)).

## Domain Verification (Resend)

### Step-by-Step Setup

#### 1. Access Resend Dashboard

1. Log into [Resend](https://resend.com/login)
2. Navigate to **Domains** (left sidebar)
3. Or go directly to: https://resend.com/domains

#### 2. Add Your Domain

**If domain is NOT listed:**
1. Click **"Add Domain"**
2. Enter: `thepaymentsnerd.co`
3. Click **"Add"**

**If domain shows "Pending" or "Failed":**
1. Click on `thepaymentsnerd.co`
2. Click **"View DNS Records"**

#### 3. Copy DNS Records

Resend will provide 3 DNS records:

1. **SPF (TXT)** - Authorizes Resend to send on your behalf
2. **DKIM (TXT)** - Cryptographic signature (unique long string)
3. **MX** - For bounce handling

**Keep this page open** while adding records to your DNS provider.

#### 4. Add Records to DNS Provider

**Common DNS Providers:**

**Vercel:**
1. Go to [Vercel Dashboard](https://vercel.com/dashboard)
2. Settings → Domains → Manage DNS
3. Add each record

**Cloudflare:**
1. Go to [Cloudflare Dashboard](https://dash.cloudflare.com/)
2. Select domain → DNS tab
3. Add records (set to "DNS only", not proxied)

**GoDaddy:**
1. Go to [GoDaddy Domains](https://dcc.godaddy.com/domains)
2. Manage DNS
3. Add records

**Not sure?** Check your domain registrar's documentation or use [WHOIS lookup](https://whois.domaintools.com/).

#### 5. Wait for Verification

- **Time:** 1-24 hours for DNS propagation
- **Status:** Check Resend dashboard for "Verified" badge
- **Verify manually:** Use `dig` commands above

#### 6. Add DMARC Record Manually

**Important:** Resend doesn't automatically add DMARC. You must add it manually:

```
Type: TXT
Name: _dmarc
Value: v=DMARC1; p=none; rua=mailto:newsletter@thepaymentsnerd.co
```

## Bounce Handling

`/api/webhooks/resend` turns Resend bounce and complaint events into subscriber status changes, so `/api/send-daily` and `/api/send-analysis` (both select only `status = 'active'`) stop mailing those addresses. Every event is also recorded in `email_analytics`.

### Webhook Configuration

**Endpoint:** `https://thepaymentsnerd.co/api/webhooks/resend`

**Configure in Resend:**
1. Go to [Resend Dashboard → Webhooks](https://resend.com/webhooks)
2. Click "Add Webhook"
3. Enter endpoint URL
4. Select events (all are stored in [`email_analytics`](#email-analytics-email_analytics-table)):
   - `email.bounced` (required: drives status changes)
   - `email.complained` (required: drives status changes)
   - `email.delivered`, `email.opened`, `email.clicked` (optional: analytics only)
5. Save and copy webhook secret
6. Add to `.env` (and to the Vercel project's environment variables):
   ```bash
   RESEND_WEBHOOK_SECRET=whsec_xxxxxxxxxxxxx
   ```

Requests without a valid Svix signature are rejected with 401. With no secret set, every request is rejected.

**Database prerequisite:** the `email_analytics` table must exist (created by `db/migrations/20261206_create_email_analytics.sql`, which is idempotent; see [Applying the migration](#applying-the-migration)). Without it the analytics insert fails and every event returns 500. The status change for a bounce or complaint still applies on the first attempt, but Resend keeps retrying the event.

### What Each Event Does

Resend reports `data.bounce.type` as `Permanent`, `Transient` or `Undetermined`. The recipient is `data.to[0]`, matched case-insensitively against `subscribers.email`.

| Event | Condition | Subscriber change |
|-------|-----------|-------------------|
| `email.bounced` | `bounce.type = Permanent` (hard bounce: no such mailbox, domain doesn't exist, address on Resend's suppression list) | `status = 'bounced'` |
| `email.bounced` | `Transient` (soft bounce: mailbox full, message too large, content rejected) or `Undetermined` | None, analytics only |
| `email.complained` | Recipient marked the email as spam | `status = 'unsubscribed'`, `unsubscribed_at = now()`, `unsubscribe_reason = 'spam_complaint'` |
| Anything else | | None, analytics only |

Status changes only apply to rows that are `pending` or `active`. A subscriber who already unsubscribed keeps their original `unsubscribed_at` and reason, and `bounced` is never overwritten.

Soft bounces are **not** escalated: there is no retry counter, and a subscriber who soft-bounces repeatedly stays `active`. To find repeat soft-bouncers:

```sql
SELECT email, count(*) AS soft_bounces
FROM email_analytics
WHERE event_type = 'bounced' AND metadata->'bounce'->>'type' IS DISTINCT FROM 'Permanent'
GROUP BY email
HAVING count(*) >= 3
ORDER BY soft_bounces DESC;
```

### Retries and Failure Handling

Resend retries any delivery that gets a non-2xx response. The handler is built so a retry is safe:

1. The subscriber update runs **before** the analytics insert. If the update fails, the handler returns 500 before writing analytics, and Resend retries the whole event.
2. The update only matches `pending`/`active` rows, so a retried event changes nothing.
3. If the analytics insert fails, the handler also returns 500. On retry the subscriber update is a no-op and the insert runs again.

An event for an address that isn't in `subscribers` (for example a test send) returns 200 and is recorded in analytics only.

A subscriber marked `bounced` or `unsubscribed` can re-subscribe through `/api/subscribe`, which resets them to `pending` and requires double opt-in again. Resend also keeps its own suppression list. A send to a suppressed address comes back as a `Permanent` bounce with subtype `Suppressed`.

### Implementation

See `web/app/api/webhooks/resend/route.ts` and its tests in `route.test.ts`.

## Email Analytics (`email_analytics` table)

Every webhook delivery that passes Svix signature verification becomes one row in `public.email_analytics`. Schema: `db/migrations/20261206_create_email_analytics.sql`. (`add_referral_system.sql` holds an older definition with `email NOT NULL`, which rejects events that have no recipient. The new migration supersedes it: on a table created from the older file it drops that constraint and adds the missing indexes.)

### Schema

| Column | Type | Written by the route as |
|---|---|---|
| `id` | `uuid` PK, default `gen_random_uuid()` | — |
| `email` | `text`, nullable | `data.to[0]`, else `data.email` (`contact.*` events); `NULL` for events with no recipient, e.g. `domain.*` |
| `event_type` | `text NOT NULL` | `delivered`, `opened`, `clicked`, `bounced`, `complained`; any other Resend type is stored raw (`email.sent`, `email.delivery_delayed`, …) |
| `newsletter_date` | `text`, nullable | The `newsletter_date` tag (`data.tags.newsletter_date`), else `data.headers["x-entity-ref-id"]`: `YYYY-MM-DD` for dailies and weekly recaps, `analysis-YYYY-MM-DD` for analyses; `NULL` for untagged mail (welcome, confirmation, test emails) |
| `metadata` | `jsonb NOT NULL` | Resend's whole `data` object: `email_id`, `from`, `to`, `subject`, `tags`, plus `click` (`link`, `timestamp`, `ipAddress`, `userAgent`) or `bounce` (`type`, `subType`, `message`) |
| `created_at` | `timestamptz NOT NULL`, default `now()` | — (time the webhook was **received**, not the event time) |

Indexes: `metadata->>'email_id'` (all events for one sent message), `email`, `(event_type, created_at)`, `created_at`, and `(newsletter_date, event_type)` where `newsletter_date` is not null.

### Access

- RLS is enabled with no policies. `anon` and `authenticated` have no privileges; `service_role` has `SELECT, INSERT, UPDATE, DELETE`.
- Only server code using `supabaseAdmin` (`SUPABASE_SERVICE_ROLE_KEY`) can read or write it. Never query it from the anon client.
- The table holds personal data: recipient addresses, click IP addresses and user agents. There is no retention policy yet.

### Failure behaviour

If the insert fails, the route logs `Error storing email analytics` with the `svix-id` (the message id shown in Resend's webhook dashboard), the Resend event type and the Postgres error `code`/`message`/`details`/`hint`, then returns **500**. It never logs the recipient or payload.

500 is deliberate. Resend retries any non-2xx delivery with exponential backoff for roughly a day, and failed messages can be replayed from the dashboard ([Retries and Replays](https://resend.com/docs/webhooks/retries-and-replays)). A 2xx would drop the event permanently. Two consequences:

- An endpoint that keeps failing is **disabled automatically** by Resend, with an email to the team. Re-enable it on the Webhooks page once the cause is fixed.
- Delivery is **at-least-once**, so duplicate rows are possible. For one-per-message events (`delivered`, `bounced`, `complained`), dedupe on `(metadata->>'email_id', event_type)`. Repeated opens and clicks can be genuine.

### Applying the migration

1. Run `db/migrations/20261206_create_email_analytics.sql` in the Supabase SQL editor. It is idempotent.
2. Only after that, run `20261020_explicit_data_api_grants.sql`. It references `email_analytics` and fails as a whole while the table is missing.
3. In Resend → Webhooks, check the endpoint is **enabled** (until now it returned 500 for every event, so it may have been auto-disabled) and subscribed to the events listed above.
4. Trigger a test email (`npm run email:test` from `web/`) and confirm rows appear.

### Known gaps

- **`newsletter_date` comes from a tag, and its webhook shape is unverified.** Resend webhook payloads do not carry custom headers, so `X-Entity-Ref-ID` never reaches the webhook. `send-daily` (which also sends the weekly recap) and `send-analysis` therefore tag every send with `newsletter_date` (`web/lib/newsletterTag.ts`), and the webhook reads it back. The Resend SDK types `data.tags` as an object keyed by tag name; this has not yet been checked against a real delivery, so the webhook also accepts a `{ name, value }` array. After the first tagged send, check one row: `metadata->'tags'` shows the shape Resend actually sent, and `newsletter_date` should be set. Events from emails sent before the tag was added stay `NULL`.
- **An invalid tag value sends the email untagged.** Resend rejects a whole send if a tag value has characters other than ASCII letters, digits, `_` and `-`, so such a value is dropped with a `console.warn` and the email goes out without it. The likely cause is an unquoted `date:` in an analysis file's frontmatter: YAML parses it as a `Date`, giving `analysis-Fri Mar 06 2026 …`. Quote the date.
- **No idempotency key.** `svix-id` is stable across retries but is not stored.
- **No event timestamp column.** The event time is the payload's top-level `created_at`, which is not stored; `metadata->>'created_at'` is when the email was sent, and `metadata->'click'->>'timestamp'` is the click time.

### Example queries

```sql
-- Engagement per edition (unique recipients per event type)
SELECT newsletter_date, event_type, count(DISTINCT email) AS recipients
FROM email_analytics
WHERE newsletter_date IS NOT NULL
GROUP BY newsletter_date, event_type
ORDER BY newsletter_date DESC, event_type;

-- Funnel for one sent message
SELECT event_type, count(*)
FROM email_analytics
WHERE metadata->>'email_id' = '<resend email id>'
GROUP BY event_type;

-- Unique clickers, last 30 days
SELECT count(DISTINCT email)
FROM email_analytics
WHERE event_type = 'clicked' AND created_at > now() - interval '30 days';

-- Most-clicked links, last 30 days
SELECT metadata->'click'->>'link' AS link, count(*) AS clicks
FROM email_analytics
WHERE event_type = 'clicked' AND created_at > now() - interval '30 days'
GROUP BY link
ORDER BY clicks DESC
LIMIT 20;
```

## Testing Email Delivery

### 1. Test Email Endpoint

Send a test email to verify configuration:

```bash
# Start dev server
cd web
npm run dev

# Send test email
curl "http://localhost:3000/api/test-email?secret=YOUR_CRON_SECRET&to=your@email.com"
```

Replace:
- `YOUR_CRON_SECRET` with value from `.env`
- `your@email.com` with your test email

### 2. Preview Email Template

Generate HTML preview without sending:

```bash
cd web
npx tsx scripts/previewEmail.ts
```

This opens the email template in your browser.

### 3. Test iCloud Delivery

**Critical Test:** Send to Apple email addresses:

```bash
curl "http://localhost:3000/api/test-email?secret=YOUR_CRON_SECRET&to=yourname@icloud.com"
```

**Check:**
- Email arrives in inbox (not spam/junk)
- Headers show DKIM/SPF pass
- Unsubscribe link works

### 4. Check Email Headers

In Apple Mail or Gmail:
1. Open received email
2. View headers ("Show Original" in Gmail)
3. Look for:
   ```
   Authentication-Results: dkim=pass; spf=pass; dmarc=pass
   ```

If any show `fail`, review DNS configuration.

### 5. Monitor Resend Dashboard

Check [Resend Dashboard → Logs](https://resend.com/logs):
- Delivery rate
- Bounce rate
- Open rate (if tracking enabled)
- Error messages

## Troubleshooting

### Issue: Emails not sending

**Symptoms:** API returns errors, subscribers don't receive emails

**Solutions:**
1. Verify `RESEND_API_KEY` in `.env` is correct
2. Check domain is verified in Resend dashboard
3. Ensure `EMAIL_FROM` matches verified domain
4. Check Supabase has active subscribers:
   ```sql
   SELECT count(*) FROM subscribers WHERE status = 'active';
   ```
5. Review Resend logs for specific errors

### Issue: Emails go to spam

**Symptoms:** Emails delivered but in spam/junk folder

**Solutions:**
1. Verify all DNS records are configured (SPF, DKIM, DMARC)
2. Check DMARC reports for alignment issues
3. Improve email content:
   - Remove spam trigger words
   - Maintain good text-to-image ratio
   - Include plain text version
4. Warm up domain (send to engaged users first)
5. Ask subscribers to mark as "Not Spam"

### Issue: iCloud bounces

**Symptoms:** `@icloud.com`, `@me.com`, `@mac.com` addresses bounce

**Solutions:**
1. Verify DMARC record exists and is valid
2. Ensure SPF/DKIM alignment with From: domain
3. Check Resend domain status is "Verified"
4. Wait 24-48 hours after DNS changes
5. Test with `dig` commands to verify DNS propagation
6. Contact Resend support if issue persists

### Issue: DNS records not propagating

**Symptoms:** `dig` commands return empty or old values

**Solutions:**
1. Wait up to 24 hours for global propagation
2. Use [WhatsMyDNS](https://www.whatsmydns.net/) to check multiple locations
3. Clear local DNS cache:
   ```bash
   # macOS
   sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder

   # Windows
   ipconfig /flushdns

   # Linux
   sudo systemd-resolve --flush-caches
   ```
4. Verify records are added to correct domain/subdomain
5. Check for typos in DNS values

### Issue: High bounce rate

**Symptoms:** More than 5% of emails bouncing

**Solutions:**
1. Enable webhook bounce handling
2. Remove invalid emails immediately
3. Implement double opt-in (already done)
4. Clean inactive subscribers (6+ months)
5. Validate email format before adding to database
6. Monitor soft bounce patterns

## DMARC Reports

After adding DMARC record, you'll receive daily aggregate reports at `newsletter@thepaymentsnerd.co`.

### Reading DMARC Reports

Reports are XML files showing:
- Number of emails sent
- SPF/DKIM pass/fail rates
- Sources of failed emails
- Receiving mail servers

### DMARC Analyzers (Free Tools)

- [DMARC Analyzer](https://www.dmarcanalyzer.com/)
- [Postmark DMARC Digests](https://dmarc.postmarkapp.com/)
- [Valimail](https://www.valimail.com/dmarc/)

### Upgrading DMARC Policy

Once SPF/DKIM consistently pass:

1. **After 1-2 weeks:** Upgrade to `p=quarantine`
   ```
   v=DMARC1; p=quarantine; rua=mailto:newsletter@thepaymentsnerd.co
   ```

2. **After 1 month:** Upgrade to `p=reject` (maximum security)
   ```
   v=DMARC1; p=reject; rua=mailto:newsletter@thepaymentsnerd.co
   ```

## Best Practices

### Content Quality

- ✅ Curated, high-value content
- ✅ Professional HTML design
- ✅ Proper text-to-HTML ratio
- ✅ No spam trigger words
- ✅ Consistent branding

### List Hygiene

- ✅ Double opt-in required
- ✅ One-click unsubscribe
- ✅ Remove hard bounces immediately (webhook sets `status = 'bounced'`)
- ✅ Unsubscribe spam complainers immediately (webhook sets `status = 'unsubscribed'`)
- ⚠️ Soft bounces are recorded but not acted on; review repeat soft-bouncers manually
- ✅ Clean inactive subscribers (6+ months)

### Sending Frequency

- ✅ Daily newsletter (consistent schedule)
- ✅ Don't send to unengaged users
- ✅ Respect user preferences
- ✅ Segment if needed (transactional vs. marketing)

### Monitoring

- ✅ Check Resend dashboard daily
- ✅ Monitor bounce rate (keep under 2%)
- ✅ Track delivery rate (aim for 98%+)
- ✅ Review DMARC reports weekly
- ✅ Watch for spam complaints

## Support Resources

### Resend
- **Documentation:** https://resend.com/docs
- **Support:** support@resend.com
- **Status:** https://status.resend.com
- **Domain Setup:** https://resend.com/docs/dashboard/domains/introduction

### Apple
- **Postmaster:** https://support.apple.com/en-us/102322
- **Contact:** icloudadmin@apple.com

### Email Tools
- **MXToolbox:** https://mxtoolbox.com/ (DNS/SPF/DKIM checker)
- **Mail Tester:** https://www.mail-tester.com/ (spam score)
- **DMARC Inspector:** https://dmarcian.com/dmarc-inspector/
- **DNS Propagation:** https://www.whatsmydns.net/

## Additional Notes

### Why DMARC is Critical

Apple iCloud Mail **requires** DMARC for inbox delivery. Without it, emails will bounce or go to spam regardless of SPF/DKIM configuration.

### Reverse DNS (rDNS)

Resend automatically configures reverse DNS for their sending IPs. You don't need to configure this manually. To verify:

1. Send a test email
2. View email headers
3. Find sending IP address
4. Use [MXToolbox Reverse Lookup](https://mxtoolbox.com/ReverseLookup.aspx)
5. Should resolve to Resend's domain

### Email Tracking

The system uses Resend's built-in tracking for:
- Opens (with Apple Mail Privacy Protection consideration)
- Clicks
- Bounces
- Complaints

**Note:** Apple Mail Privacy Protection affects open rate accuracy. Focus on clicks and engagement instead.

### Compliance

The email system complies with:
- **CAN-SPAM Act** (US)
- **GDPR** (EU) - if applicable
- **CASL** (Canada) - if applicable
- **Apple Mail Privacy Protection**
- **RFC 5321** (SMTP)
- **RFC 5322** (Email format)

## Summary

For successful email delivery:

1. **Verify domain in Resend** - Add SPF, DKIM, MX records
2. **Add DMARC manually** - Required for Apple iCloud
3. **Set up webhooks** - Handle bounces automatically
4. **Test thoroughly** - Send to iCloud, Gmail, Outlook
5. **Monitor daily** - Check Resend dashboard and DMARC reports
6. **Maintain list hygiene** - Remove bounces and inactive subscribers

**Timeline:** Setup takes 15-30 minutes + 1-24 hours for DNS propagation.
