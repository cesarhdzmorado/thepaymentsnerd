/**
 * Per-edition attribution of Resend webhook events.
 *
 * Resend webhook payloads do not carry custom headers, so the X-Entity-Ref-ID
 * set on sends never reaches /api/webhooks/resend. Tags do: they are sent as
 * `tags: [{ name, value }]` and come back in the webhook's `data.tags`.
 */

export const NEWSLETTER_DATE_TAG = "newsletter_date";

// Resend's rule for tag names and values. A send carrying an invalid tag is
// rejected as a whole, so values are checked before they are attached.
const TAG_VALUE_RE = /^[A-Za-z0-9_-]{1,256}$/;

export interface EmailTag {
  name: string;
  value: string;
}

/**
 * Tags for `resend.emails.send` identifying the edition (`YYYY-MM-DD` for
 * dailies, `analysis-YYYY-MM-DD` for analyses). Returns undefined, so the send
 * goes out untagged, when `value` is not a valid Resend tag value: analytics
 * metadata must never stop an email from being sent.
 */
export function newsletterDateTags(value: unknown): EmailTag[] | undefined {
  if (typeof value === "string" && TAG_VALUE_RE.test(value)) {
    return [{ name: NEWSLETTER_DATE_TAG, value }];
  }
  console.warn(
    `Sending without a ${NEWSLETTER_DATE_TAG} tag: ${JSON.stringify(String(value))} is not a valid Resend tag value`
  );
  return undefined;
}

/**
 * Edition id of a Resend webhook event, from its `data` object: the
 * `newsletter_date` tag, else the legacy `x-entity-ref-id` header lookup.
 *
 * Tags are read keyed by name (`{ newsletter_date: "2026-12-04" }`, the shape
 * the Resend SDK's webhook types declare) or as a `{ name, value }` array (the
 * shape used when sending), because the webhook shape has not yet been checked
 * against a real delivery.
 */
export function readNewsletterDate(data: { tags?: unknown; headers?: unknown }): string | null {
  const { tags } = data;
  let tagged: unknown;
  if (Array.isArray(tags)) {
    tagged = tags.find((tag) => tag?.name === NEWSLETTER_DATE_TAG)?.value;
  } else if (tags && typeof tags === "object") {
    tagged = (tags as Record<string, unknown>)[NEWSLETTER_DATE_TAG];
  }
  if (typeof tagged === "string" && tagged) return tagged;

  const header = (data.headers as Record<string, unknown> | undefined)?.["x-entity-ref-id"];
  return typeof header === "string" && header ? header : null;
}
