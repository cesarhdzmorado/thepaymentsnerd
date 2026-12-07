/* eslint-disable @typescript-eslint/no-explicit-any */

import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { verifySvixSignature } from "@/lib/webhookSignature";
import { readNewsletterDate } from "@/lib/newsletterTag";

/**
 * Resend webhook handler: list hygiene + email analytics
 * Events: email.sent, email.delivered, email.bounced, email.opened, email.clicked, email.complained
 *
 * Setup in Resend:
 * 1. Go to https://resend.com/webhooks
 * 2. Add webhook URL: https://yourdomain.com/api/webhooks/resend
 * 3. Subscribe to: delivered, opened, clicked, bounced, complained
 * 4. Copy the webhook's signing secret into RESEND_WEBHOOK_SECRET
 *
 * Every request must carry a valid Svix signature; without the secret the
 * endpoint rejects everything.
 *
 * Subscriber status:
 * - email.bounced with bounce.type "Permanent" (hard bounce) -> status 'bounced'
 * - email.complained (spam report) -> status 'unsubscribed', reason 'spam_complaint'
 * Transient and Undetermined bounces only reach analytics.
 *
 * Retries: Resend retries any non-2xx delivery. The status update runs before
 * the analytics insert and only moves 'pending'/'active' rows, so a retried
 * event is a no-op on subscribers and cannot duplicate an analytics row that
 * was never written. A failed status update returns 500 so Resend retries it.
 */

/** Statuses the webhook may move out of. 'bounced' and 'unsubscribed' are terminal here. */
const MAILABLE_STATUSES = ["pending", "active"];

/** Resend bounce types are "Permanent" (hard), "Transient" (soft) and "Undetermined". */
function isHardBounce(bounce: unknown): boolean {
  const type = (bounce as { type?: unknown } | null | undefined)?.type;
  return typeof type === "string" && type.toLowerCase() === "permanent";
}

/** Subscriber emails are stored trimmed and lowercased by /api/subscribe. */
function normalizeRecipient(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email || null;
}

function subscriberUpdateFor(eventType: string, data: any): Record<string, string> | null {
  if (eventType === "email.bounced" && isHardBounce(data.bounce)) {
    return { status: "bounced" };
  }
  if (eventType === "email.complained") {
    return {
      status: "unsubscribed",
      unsubscribed_at: new Date().toISOString(),
      unsubscribe_reason: "spam_complaint",
    };
  }
  return null;
}

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();

    if (!verifySvixSignature(rawBody, req.headers, process.env.RESEND_WEBHOOK_SECRET)) {
      return NextResponse.json({ ok: false, error: "Invalid signature" }, { status: 401 });
    }

    const payload = JSON.parse(rawBody);

    // Extract event data
    const eventType = payload.type; // e.g., "email.delivered", "email.opened"
    const data = payload.data;

    if (!eventType || !data) {
      console.error("Invalid webhook payload: missing type or data");
      return NextResponse.json({ ok: false, error: "Invalid payload" }, { status: 400 });
    }

    // Extract relevant fields
    const email = data.to?.[0] || data.email || null;
    // newsletter_date tag set by send-daily / send-analysis (webhook payloads
    // carry tags, not custom headers), else the legacy header lookup.
    const newsletterDate = readNewsletterDate(data);

    // Stop mailing hard-bounced and complaining addresses
    const subscriberUpdate = subscriberUpdateFor(eventType, data);
    if (subscriberUpdate) {
      const recipient = normalizeRecipient(data.to?.[0]);
      if (!recipient) {
        console.warn(`${eventType} without a recipient; subscriber status not changed`);
      } else {
        const { data: updated, error: updateError } = await supabaseAdmin
          .from("subscribers")
          .update(subscriberUpdate)
          .eq("email", recipient)
          .in("status", MAILABLE_STATUSES)
          .select("email");

        if (updateError) {
          console.error(`Error updating subscriber for ${eventType}:`, updateError.message);
          return NextResponse.json({ ok: false, error: "Database error" }, { status: 500 });
        }

        if (updated?.length) {
          console.log(`Subscriber ${recipient} set to ${subscriberUpdate.status} (${eventType})`);
        } else {
          console.log(`${eventType} for ${recipient}: no pending/active subscriber, status unchanged`);
        }
      }
    }

    // Map Resend event types to our simplified types
    const eventTypeMap: Record<string, string> = {
      "email.delivered": "delivered",
      "email.opened": "opened",
      "email.clicked": "clicked",
      "email.bounced": "bounced",
      "email.complained": "complained",
    };

    const simplifiedEventType = eventTypeMap[eventType] || eventType;

    // Store in email_analytics table
    const { error } = await supabaseAdmin
      .from("email_analytics")
      .insert({
        email,
        event_type: simplifiedEventType,
        newsletter_date: newsletterDate,
        metadata: data,
      });

    if (error) {
      // Resend retries any non-2xx delivery with backoff for about a day and
      // lets failed messages be replayed from the dashboard, so a 5xx gets this
      // event stored once the database recovers; a 2xx would drop it for good.
      // svix-id matches the message id in Resend's webhook dashboard. Recipient
      // and payload stay out of the log.
      console.error("Error storing email analytics", {
        svixId: req.headers.get("svix-id"),
        eventType,
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
      });
      return NextResponse.json({ ok: false, error: "Database error" }, { status: 500 });
    }

    console.log(`Email analytics recorded: ${simplifiedEventType} for ${email}`);
    return NextResponse.json({ ok: true });

  } catch (e: any) {
    console.error("Resend webhook error:", e?.message || e);
    return NextResponse.json({ ok: false, error: "Internal error" }, { status: 500 });
  }
}
