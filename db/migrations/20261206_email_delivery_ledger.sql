-- Durable per-campaign, per-recipient delivery ledger.
-- The API stores the subscriber UUID, never the email address.
-- Apply before deploying code that calls claim_email_delivery.

BEGIN;

CREATE TABLE IF NOT EXISTS public.email_campaigns (
  campaign_key text PRIMARY KEY,
  content_hash text NOT NULL CHECK (content_hash ~ '^[0-9a-f]{64}$'),
  subject text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.email_deliveries (
  campaign_key text NOT NULL,
  subscriber_id uuid NOT NULL REFERENCES public.subscribers(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('sending', 'accepted', 'failed')),
  attempt_count integer NOT NULL DEFAULT 1 CHECK (attempt_count > 0),
  resend_email_id text,
  last_error text,
  lease_expires_at timestamptz,
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (campaign_key, subscriber_id)
);

CREATE INDEX IF NOT EXISTS idx_email_deliveries_status_updated
  ON public.email_deliveries (status, updated_at);

COMMENT ON TABLE public.email_deliveries IS
  'Private ledger preventing duplicate campaign sends. It stores subscriber UUIDs, not email addresses.';
COMMENT ON TABLE public.email_campaigns IS
  'Immutable campaign payload fingerprint and first-generated subject used for byte-stable retries.';

ALTER TABLE public.email_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_deliveries ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.email_campaigns FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL PRIVILEGES ON TABLE public.email_deliveries FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.email_campaigns TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.email_deliveries TO service_role;

CREATE OR REPLACE FUNCTION public.register_email_campaign(
  p_campaign_key text,
  p_content_hash text,
  p_subject text
)
RETURNS TABLE(subject text, content_matches boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.email_campaigns (campaign_key, content_hash, subject)
  VALUES (p_campaign_key, p_content_hash, p_subject)
  ON CONFLICT (campaign_key) DO NOTHING;

  SELECT campaign.subject, campaign.content_hash = p_content_hash
  INTO subject, content_matches
  FROM public.email_campaigns AS campaign
  WHERE campaign.campaign_key = p_campaign_key;

  RETURN NEXT;
END;
$$;

CREATE OR REPLACE FUNCTION public.claim_email_delivery(
  p_campaign_key text,
  p_subscriber_id uuid
)
RETURNS TABLE(outcome text, attempt_count integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  current_status text;
  current_attempt_count integer;
BEGIN
  INSERT INTO public.email_deliveries (
    campaign_key,
    subscriber_id,
    status,
    lease_expires_at
  )
  VALUES (
    p_campaign_key,
    p_subscriber_id,
    'sending',
    now() + interval '15 minutes'
  )
  ON CONFLICT (campaign_key, subscriber_id) DO NOTHING;

  IF FOUND THEN
    outcome := 'claimed';
    attempt_count := 1;
    RETURN NEXT;
    RETURN;
  END IF;

  UPDATE public.email_deliveries AS delivery
  SET status = 'sending',
      attempt_count = delivery.attempt_count + 1,
      last_error = NULL,
      lease_expires_at = now() + interval '15 minutes',
      updated_at = now()
  WHERE delivery.campaign_key = p_campaign_key
    AND delivery.subscriber_id = p_subscriber_id
    AND (
      delivery.status = 'failed'
      OR (
        delivery.status = 'sending'
        AND delivery.lease_expires_at < now()
      )
    )
  RETURNING delivery.attempt_count INTO current_attempt_count;

  IF FOUND THEN
    outcome := 'claimed';
    attempt_count := current_attempt_count;
    RETURN NEXT;
    RETURN;
  END IF;

  SELECT delivery.status, delivery.attempt_count
  INTO current_status, current_attempt_count
  FROM public.email_deliveries AS delivery
  WHERE delivery.campaign_key = p_campaign_key
    AND delivery.subscriber_id = p_subscriber_id;

  outcome := CASE WHEN current_status = 'accepted' THEN 'accepted' ELSE 'busy' END;
  attempt_count := current_attempt_count;
  RETURN NEXT;
END;
$$;

CREATE OR REPLACE FUNCTION public.accept_email_delivery(
  p_campaign_key text,
  p_subscriber_id uuid,
  p_resend_email_id text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE public.email_deliveries
  SET status = 'accepted',
      resend_email_id = p_resend_email_id,
      last_error = NULL,
      lease_expires_at = NULL,
      accepted_at = COALESCE(accepted_at, now()),
      updated_at = now()
  WHERE campaign_key = p_campaign_key
    AND subscriber_id = p_subscriber_id
    AND status = 'sending';
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.fail_email_delivery(
  p_campaign_key text,
  p_subscriber_id uuid,
  p_error text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE public.email_deliveries
  SET status = 'failed',
      last_error = left(p_error, 500),
      lease_expires_at = NULL,
      updated_at = now()
  WHERE campaign_key = p_campaign_key
    AND subscriber_id = p_subscriber_id
    AND status = 'sending';
  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.register_email_campaign(text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_email_delivery(text, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.accept_email_delivery(text, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.fail_email_delivery(text, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_email_campaign(text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_email_delivery(text, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.accept_email_delivery(text, uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.fail_email_delivery(text, uuid, text) TO service_role;

COMMIT;
