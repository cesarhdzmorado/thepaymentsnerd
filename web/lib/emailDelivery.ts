import { createHash } from "crypto";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

type EmailPayload = {
  from: string;
  to: string;
  subject: string;
  html: string;
  headers?: Record<string, string>;
  tags?: Array<{ name: string; value: string }>;
};

type EmailSender = {
  emails: {
    send: (
      payload: EmailPayload,
      options?: { idempotencyKey?: string }
    ) => Promise<{
      data: { id: string } | null;
      error: { message?: string } | null;
    }>;
  };
};

type DeliveryRecipient = {
  id: string;
  email: string;
  referralCode: string | null;
};

type DeliveryError = {
  recipient: string;
  phase: "claim" | "render" | "provider" | "ledger";
  error: string;
};

export type DeliverySummary = {
  ok: boolean;
  campaign: string;
  total: number;
  accepted: number;
  acceptedNow: number;
  alreadyAccepted: number;
  failed: number;
  deferred: number;
  unconfirmed: number;
  errors?: DeliveryError[];
};

type DeliverCampaignParams = {
  campaignKey: string;
  recipients: DeliveryRecipient[];
  resend: EmailSender;
  buildEmail: (recipient: DeliveryRecipient) => Promise<EmailPayload>;
  delayMs?: number;
};

type ClaimOutcome = "claimed" | "accepted" | "busy";

const delay = (ms: number) =>
  ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve();

function errorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted-email]")
    .replace(/[\r\n]+/g, " ")
    .slice(0, 500);
}

export function makeIdempotencyKey(
  campaignKey: string,
  subscriberId: string
): string {
  const digest = createHash("sha256")
    .update(`${campaignKey}:${subscriberId}`)
    .digest("hex");
  return `tpn-${digest}`;
}

export function makeCampaignContentHash(content: unknown): string {
  const serialized = typeof content === "string" ? content : JSON.stringify(content);
  return createHash("sha256").update(serialized).digest("hex");
}

export async function registerCampaign(
  campaignKey: string,
  contentHash: string,
  proposedSubject: string
): Promise<string> {
  const { data, error } = await supabaseAdmin.rpc("register_email_campaign", {
    p_campaign_key: campaignKey,
    p_content_hash: contentHash,
    p_subject: proposedSubject,
  });
  if (error) throw new Error(`Campaign registration failed: ${error.message}`);

  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.content_matches) {
    throw new Error(
      `Campaign ${campaignKey} already exists with different content`
    );
  }
  if (typeof row.subject !== "string" || !row.subject) {
    throw new Error("Campaign registration returned no subject");
  }
  return row.subject;
}

async function claimDelivery(
  campaignKey: string,
  subscriberId: string
): Promise<ClaimOutcome> {
  const { data, error } = await supabaseAdmin.rpc("claim_email_delivery", {
    p_campaign_key: campaignKey,
    p_subscriber_id: subscriberId,
  });

  if (error) throw new Error(`Delivery claim failed: ${error.message}`);

  const row = Array.isArray(data) ? data[0] : data;
  const outcome = row?.outcome as ClaimOutcome | undefined;
  if (!outcome || !["claimed", "accepted", "busy"].includes(outcome)) {
    throw new Error("Delivery claim returned an invalid outcome");
  }
  return outcome;
}

async function recordAccepted(
  campaignKey: string,
  subscriberId: string,
  resendEmailId: string
): Promise<void> {
  const { data, error } = await supabaseAdmin.rpc("accept_email_delivery", {
    p_campaign_key: campaignKey,
    p_subscriber_id: subscriberId,
    p_resend_email_id: resendEmailId,
  });
  if (error || data !== true) {
    throw new Error(
      `Delivery acceptance was not recorded${error?.message ? `: ${error.message}` : ""}`
    );
  }
}

async function recordFailure(
  campaignKey: string,
  subscriberId: string,
  message: string
): Promise<void> {
  const { error } = await supabaseAdmin.rpc("fail_email_delivery", {
    p_campaign_key: campaignKey,
    p_subscriber_id: subscriberId,
    p_error: message,
  });
  if (error) throw new Error(`Delivery failure was not recorded: ${error.message}`);
}

export async function deliverCampaign({
  campaignKey,
  recipients,
  resend,
  buildEmail,
  delayMs = 600,
}: DeliverCampaignParams): Promise<DeliverySummary> {
  let acceptedNow = 0;
  let alreadyAccepted = 0;
  let failed = 0;
  let deferred = 0;
  let unconfirmed = 0;
  const errors: DeliveryError[] = [];

  for (const recipient of recipients) {
    const recipientRef = createHash("sha256").update(recipient.id).digest("hex").slice(0, 12);
    let outcome: ClaimOutcome;

    try {
      outcome = await claimDelivery(campaignKey, recipient.id);
    } catch (error) {
      failed++;
      errors.push({ recipient: recipientRef, phase: "claim", error: errorMessage(error) });
      continue;
    }

    if (outcome === "accepted") {
      alreadyAccepted++;
      continue;
    }
    if (outcome === "busy") {
      deferred++;
      continue;
    }

    let payload: EmailPayload;
    try {
      payload = await buildEmail(recipient);
    } catch (error) {
      const message = errorMessage(error);
      failed++;
      errors.push({ recipient: recipientRef, phase: "render", error: message });
      try {
        await recordFailure(campaignKey, recipient.id, message);
      } catch (ledgerError) {
        errors.push({
          recipient: recipientRef,
          phase: "ledger",
          error: errorMessage(ledgerError),
        });
      }
      continue;
    }

    try {
      const result = await resend.emails.send(payload, {
        idempotencyKey: makeIdempotencyKey(campaignKey, recipient.id),
      });

      if (!result.data?.id) {
        const message = errorMessage(
          result.error?.message || "Resend returned no email id"
        );
        failed++;
        errors.push({ recipient: recipientRef, phase: "provider", error: message });
        try {
          await recordFailure(campaignKey, recipient.id, message);
        } catch (ledgerError) {
          errors.push({
            recipient: recipientRef,
            phase: "ledger",
            error: errorMessage(ledgerError),
          });
        }
      } else {
        try {
          await recordAccepted(campaignKey, recipient.id, result.data.id);
          acceptedNow++;
        } catch (error) {
          unconfirmed++;
          errors.push({ recipient: recipientRef, phase: "ledger", error: errorMessage(error) });
        }
      }
    } catch (error) {
      const message = errorMessage(error);
      failed++;
      errors.push({ recipient: recipientRef, phase: "provider", error: message });
      try {
        await recordFailure(campaignKey, recipient.id, message);
      } catch (ledgerError) {
        errors.push({
          recipient: recipientRef,
          phase: "ledger",
          error: errorMessage(ledgerError),
        });
      }
    }

    await delay(delayMs);
  }

  const accepted = acceptedNow + alreadyAccepted;
  const ok = accepted === recipients.length;
  return {
    ok,
    campaign: campaignKey,
    total: recipients.length,
    accepted,
    acceptedNow,
    alreadyAccepted,
    failed,
    deferred,
    unconfirmed,
    errors: errors.length > 0 ? errors : undefined,
  };
}
