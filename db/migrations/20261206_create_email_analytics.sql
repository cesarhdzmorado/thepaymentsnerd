-- Resend webhook event log written by web/app/api/webhooks/resend/route.ts.
--
-- add_referral_system.sql also defines this table, but production only ever
-- got that file's subscribers changes, so every webhook insert has failed.
-- This file is the canonical definition. It is idempotent and converges with
-- the older definition if that was applied somewhere (see DROP NOT NULL below).
--
-- Apply this BEFORE 20261020_explicit_data_api_grants.sql: that file revokes
-- and grants on public.email_analytics and errors out (rolling back all of
-- its grants) while the table does not exist.

BEGIN;

CREATE TABLE IF NOT EXISTS public.email_analytics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Columns the route inserts:
  email text,                 -- data.to[0], else data.email; NULL for events with no recipient (domain.*)
  event_type text NOT NULL,   -- delivered | opened | clicked | bounced | complained, else the raw Resend type
  newsletter_date text,       -- send's X-Entity-Ref-ID: 'YYYY-MM-DD' (daily) or 'analysis-YYYY-MM-DD'
  metadata jsonb NOT NULL,    -- the full Resend event `data` object
  -- Filled by default. Time the webhook was received, not the event time:
  -- Resend retries a failed delivery for over a day.
  created_at timestamptz NOT NULL DEFAULT now()
);

-- The older definition had email NOT NULL, which would reject recipient-less
-- events and make Resend retry them until it gives up. No-op on a fresh table.
ALTER TABLE public.email_analytics ALTER COLUMN email DROP NOT NULL;

COMMENT ON TABLE public.email_analytics IS
  'Resend webhook events (one row per delivery received). Written only by the service role from /api/webhooks/resend.';

-- All events for one sent message (Resend email id).
CREATE INDEX IF NOT EXISTS idx_email_analytics_email_id
  ON public.email_analytics ((metadata ->> 'email_id'));
-- Per-recipient history; also serves data-subject deletion requests.
CREATE INDEX IF NOT EXISTS idx_email_analytics_email
  ON public.email_analytics (email);
-- "Clicks in the last 30 days" style queries.
CREATE INDEX IF NOT EXISTS idx_email_analytics_event_type_created_at
  ON public.email_analytics (event_type, created_at);
-- Time-range scans across all event types and retention purges.
CREATE INDEX IF NOT EXISTS idx_email_analytics_created_at
  ON public.email_analytics (created_at);
-- Per-edition funnel (delivered -> opened -> clicked).
CREATE INDEX IF NOT EXISTS idx_email_analytics_newsletter_date_event_type
  ON public.email_analytics (newsletter_date, event_type)
  WHERE newsletter_date IS NOT NULL;

-- Server-side only. Revoke everything first so the end state is the same
-- whether or not the project still auto-grants ALL on new public tables to
-- anon, authenticated and service_role (production still does).
REVOKE ALL PRIVILEGES ON TABLE public.email_analytics FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.email_analytics TO service_role;

-- No policies: anon and authenticated get nothing even if granted later by
-- mistake. service_role bypasses RLS.
ALTER TABLE public.email_analytics ENABLE ROW LEVEL SECURITY;

COMMIT;
