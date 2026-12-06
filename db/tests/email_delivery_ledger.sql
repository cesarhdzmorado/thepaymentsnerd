\set ON_ERROR_STOP on

INSERT INTO public.subscribers (id, email) VALUES
  ('11111111-1111-4111-8111-111111111111', 'first@example.com'),
  ('22222222-2222-4222-8222-222222222222', 'second@example.com');

DO $$
DECLARE
  result_outcome text;
  result_attempt integer;
  registered_subject text;
  registered_matches boolean;
BEGIN
  SELECT campaign.subject, campaign.content_matches
  INTO registered_subject, registered_matches
  FROM public.register_email_campaign(
    'daily:2026-12-06',
    repeat('a', 64),
    'First subject'
  ) AS campaign;
  IF registered_subject <> 'First subject' OR NOT registered_matches THEN
    RAISE EXCEPTION 'initial campaign registration mismatch';
  END IF;

  SELECT campaign.subject, campaign.content_matches
  INTO registered_subject, registered_matches
  FROM public.register_email_campaign(
    'daily:2026-12-06',
    repeat('a', 64),
    'Different generated subject'
  ) AS campaign;
  IF registered_subject <> 'First subject' OR NOT registered_matches THEN
    RAISE EXCEPTION 'campaign subject was not stable';
  END IF;

  SELECT campaign.subject, campaign.content_matches
  INTO registered_subject, registered_matches
  FROM public.register_email_campaign(
    'daily:2026-12-06',
    repeat('b', 64),
    'First subject'
  ) AS campaign;
  IF registered_matches THEN
    RAISE EXCEPTION 'campaign mutation was not detected';
  END IF;

  SELECT outcome, attempt_count INTO result_outcome, result_attempt
  FROM public.claim_email_delivery(
    'daily:2026-12-06',
    '11111111-1111-4111-8111-111111111111'
  );
  IF result_outcome <> 'claimed' OR result_attempt <> 1 THEN
    RAISE EXCEPTION 'first claim mismatch: %, %', result_outcome, result_attempt;
  END IF;

  SELECT outcome, attempt_count INTO result_outcome, result_attempt
  FROM public.claim_email_delivery(
    'daily:2026-12-06',
    '11111111-1111-4111-8111-111111111111'
  );
  IF result_outcome <> 'busy' OR result_attempt <> 1 THEN
    RAISE EXCEPTION 'overlapping claim mismatch: %, %', result_outcome, result_attempt;
  END IF;

  IF NOT public.accept_email_delivery(
    'daily:2026-12-06',
    '11111111-1111-4111-8111-111111111111',
    'resend-email-1'
  ) THEN
    RAISE EXCEPTION 'acceptance was not recorded';
  END IF;

  SELECT outcome, attempt_count INTO result_outcome, result_attempt
  FROM public.claim_email_delivery(
    'daily:2026-12-06',
    '11111111-1111-4111-8111-111111111111'
  );
  IF result_outcome <> 'accepted' OR result_attempt <> 1 THEN
    RAISE EXCEPTION 'accepted replay mismatch: %, %', result_outcome, result_attempt;
  END IF;

  SELECT outcome, attempt_count INTO result_outcome, result_attempt
  FROM public.claim_email_delivery(
    'daily:2026-12-06',
    '22222222-2222-4222-8222-222222222222'
  );
  IF result_outcome <> 'claimed' THEN
    RAISE EXCEPTION 'second recipient was not claimed';
  END IF;

  IF NOT public.fail_email_delivery(
    'daily:2026-12-06',
    '22222222-2222-4222-8222-222222222222',
    'temporary provider failure'
  ) THEN
    RAISE EXCEPTION 'failure was not recorded';
  END IF;

  SELECT outcome, attempt_count INTO result_outcome, result_attempt
  FROM public.claim_email_delivery(
    'daily:2026-12-06',
    '22222222-2222-4222-8222-222222222222'
  );
  IF result_outcome <> 'claimed' OR result_attempt <> 2 THEN
    RAISE EXCEPTION 'failed retry mismatch: %, %', result_outcome, result_attempt;
  END IF;

  IF has_table_privilege('anon', 'public.email_deliveries', 'SELECT')
     OR has_table_privilege('authenticated', 'public.email_deliveries', 'SELECT') THEN
    RAISE EXCEPTION 'browser roles can read the private delivery ledger';
  END IF;

  IF has_function_privilege('anon', 'public.claim_email_delivery(text,uuid)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.claim_email_delivery(text,uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'browser roles can execute delivery claims';
  END IF;

  IF has_function_privilege('anon', 'public.register_email_campaign(text,text,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'browser roles can register campaigns';
  END IF;

  IF NOT has_function_privilege('service_role', 'public.claim_email_delivery(text,uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'service_role cannot execute delivery claims';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'email_deliveries'
      AND column_name = 'email'
  ) THEN
    RAISE EXCEPTION 'delivery ledger must not store email addresses';
  END IF;
END;
$$;
