import crypto from "crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({
  NextResponse: {
    json: (body: unknown, init?: { status?: number }) => ({
      status: init?.status ?? 200,
      json: async () => body,
    }),
  },
}));

const mockFrom = vi.fn();
const mockInsert = vi.fn();

vi.mock("@/lib/supabaseAdmin", () => ({
  supabaseAdmin: {
    from: (table: string) => {
      mockFrom(table);
      return { insert: (...args: unknown[]) => mockInsert(...args) };
    },
  },
}));

// Real Svix verification (no "@/" alias under vitest), so requests must be signed.
vi.mock("@/lib/webhookSignature", () => import("../../../../lib/webhookSignature"));
vi.mock("@/lib/newsletterTag", () => import("../../../../lib/newsletterTag"));

const KEY = Buffer.from("resend-webhook-test-key");
vi.stubEnv("RESEND_WEBHOOK_SECRET", `whsec_${KEY.toString("base64")}`);

import { POST } from "./route";

const OPENED_EVENT = {
  type: "email.opened",
  created_at: "2026-12-04T09:00:05.000Z",
  data: {
    email_id: "4ef9a417-02e9-4d39-ad75-9611e0fcc33c",
    created_at: "2026-12-04T08:30:00.000Z",
    from: "The Payments Nerd <newsletter@thepaymentsnerd.co>",
    to: ["reader@example.com"],
    subject: "The Payments Nerd",
  },
};

function signedRequest(payload: unknown, svixId = "msg_test_1") {
  const body = JSON.stringify(payload);
  const ts = Math.floor(Date.now() / 1000);
  const signature = crypto.createHmac("sha256", KEY).update(`${svixId}.${ts}.${body}`).digest("base64");
  return new Request("https://localhost/api/webhooks/resend", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "svix-id": svixId,
      "svix-timestamp": String(ts),
      "svix-signature": `v1,${signature}`,
    },
    body,
  });
}

describe("POST /api/webhooks/resend", () => {
  let consoleError: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    mockFrom.mockReset();
    mockInsert.mockReset();
    vi.spyOn(console, "log").mockImplementation(() => {});
    consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("stores the event in email_analytics with the columns the migration defines", async () => {
    mockInsert.mockResolvedValue({ error: null });

    const res = await POST(signedRequest(OPENED_EVENT));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(mockFrom).toHaveBeenCalledWith("email_analytics");
    expect(mockInsert).toHaveBeenCalledWith({
      email: "reader@example.com",
      event_type: "opened",
      newsletter_date: null,
      metadata: OPENED_EVENT.data,
    });
  });

  it("stores the newsletter_date tag as newsletter_date", async () => {
    mockInsert.mockResolvedValue({ error: null });
    // Webhook payloads carry tags keyed by name (Resend SDK BaseEmailEventData)
    // and no custom headers.
    const event = {
      ...OPENED_EVENT,
      data: { ...OPENED_EVENT.data, tags: { newsletter_date: "2026-12-04" } },
    };

    const res = await POST(signedRequest(event));

    expect(res.status).toBe(200);
    expect(mockInsert).toHaveBeenCalledWith({
      email: "reader@example.com",
      event_type: "opened",
      newsletter_date: "2026-12-04",
      metadata: event.data,
    });
  });

  it("stores the analysis edition id from the tag", async () => {
    mockInsert.mockResolvedValue({ error: null });
    const event = {
      type: "email.clicked",
      data: { ...OPENED_EVENT.data, tags: { newsletter_date: "analysis-2026-03-06" } },
    };

    await POST(signedRequest(event));

    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({ event_type: "clicked", newsletter_date: "analysis-2026-03-06" })
    );
  });

  it("stores events without a recipient with a null email", async () => {
    mockInsert.mockResolvedValue({ error: null });

    const res = await POST(signedRequest({ type: "domain.updated", data: { id: "d_1", name: "thepaymentsnerd.co" } }));

    expect(res.status).toBe(200);
    expect(mockInsert).toHaveBeenCalledWith(expect.objectContaining({ email: null, event_type: "domain.updated" }));
  });

  it("returns 500 and logs the database error when the insert fails, so Resend retries", async () => {
    mockInsert.mockResolvedValue({
      error: {
        code: "42P01",
        message: 'relation "public.email_analytics" does not exist',
        details: null,
        hint: null,
      },
    });

    const res = await POST(signedRequest(OPENED_EVENT, "msg_insert_fails"));

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ ok: false, error: "Database error" });
    expect(consoleError).toHaveBeenCalledWith(
      "Error storing email analytics",
      expect.objectContaining({
        svixId: "msg_insert_fails",
        eventType: "email.opened",
        code: "42P01",
        message: 'relation "public.email_analytics" does not exist',
      })
    );
    // The recipient address must not end up in the error log.
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain("reader@example.com");
  });

  it("returns 500 when the insert throws (e.g. Supabase unreachable)", async () => {
    mockInsert.mockRejectedValue(new Error("fetch failed"));

    const res = await POST(signedRequest(OPENED_EVENT));

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ ok: false, error: "Internal error" });
    expect(consoleError).toHaveBeenCalledWith("Resend webhook error:", "fetch failed");
  });

  it("rejects unsigned requests without touching the database", async () => {
    const req = new Request("https://localhost/api/webhooks/resend", {
      method: "POST",
      body: JSON.stringify(OPENED_EVENT),
    });

    const res = await POST(req);

    expect(res.status).toBe(401);
    expect(mockInsert).not.toHaveBeenCalled();
  });
});
