import crypto from "crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({
  NextResponse: {
    json: (body: unknown, init?: { status?: number }) => ({
      status: init?.status ?? 200,
      json: async () => body,
    }),
  },
}));

// In-memory stand-in for the two tables the route touches. Update filters are
// applied for real, so status guards and retry idempotency are exercised.
const fake = vi.hoisted(() => {
  type Row = Record<string, unknown>;
  type Result = { data: Row[] | null; error: { message: string } | null };

  const state = {
    tables: { subscribers: [] as Row[], email_analytics: [] as Row[] } as Record<string, Row[]>,
    calls: [] as string[],
    updateError: null as string | null,
    insertError: null as string | null,
  };

  class UpdateBuilder implements PromiseLike<Result> {
    private filters: Array<(row: Row) => boolean> = [];
    constructor(private table: string, private values: Row) {}
    eq(column: string, value: unknown) {
      this.filters.push((row) => row[column] === value);
      return this;
    }
    in(column: string, values: unknown[]) {
      this.filters.push((row) => values.includes(row[column]));
      return this;
    }
    select() {
      return this;
    }
    then<A = Result, B = never>(
      onFulfilled?: ((value: Result) => A | PromiseLike<A>) | null,
      onRejected?: ((reason: unknown) => B | PromiseLike<B>) | null
    ): PromiseLike<A | B> {
      state.calls.push(`update:${this.table}`);
      let result: Result;
      if (state.updateError) {
        result = { data: null, error: { message: state.updateError } };
      } else {
        const matched = state.tables[this.table].filter((row) => this.filters.every((f) => f(row)));
        for (const row of matched) Object.assign(row, this.values);
        result = { data: matched.map((row) => ({ email: row.email })), error: null };
      }
      return Promise.resolve(result).then(onFulfilled, onRejected);
    }
  }

  const supabaseAdmin = {
    from: (table: string) => ({
      update: (values: Row) => new UpdateBuilder(table, values),
      insert: async (row: Row) => {
        state.calls.push(`insert:${table}`);
        if (state.insertError) return { error: { message: state.insertError } };
        state.tables[table].push(row);
        return { error: null };
      },
    }),
  };

  return { state, supabaseAdmin };
});

vi.mock("@/lib/supabaseAdmin", () => ({ supabaseAdmin: fake.supabaseAdmin }));
// Vitest has no "@/" alias; use the real verifier so requests are signed end to end.
vi.mock("@/lib/webhookSignature", () => import("../../../../lib/webhookSignature"));

const KEY = Buffer.from("resend-webhook-test-key");
vi.stubEnv("RESEND_WEBHOOK_SECRET", `whsec_${KEY.toString("base64")}`);

import { POST } from "./route";

function signedRequest(payload: unknown, { valid = true } = {}) {
  const body = JSON.stringify(payload);
  const id = "msg_test";
  const ts = Math.floor(Date.now() / 1000);
  const signature = crypto.createHmac("sha256", KEY).update(`${id}.${ts}.${body}`).digest("base64");
  return new Request("https://localhost/api/webhooks/resend", {
    method: "POST",
    body,
    headers: {
      "svix-id": id,
      "svix-timestamp": String(ts),
      "svix-signature": `v1,${valid ? signature : "bogus"}`,
    },
  });
}

function bounceEvent(to: string, bounce?: { type: string; subType: string; message: string }) {
  return {
    type: "email.bounced",
    created_at: "2026-12-07T08:31:00.000Z",
    data: {
      email_id: "em_1",
      to: [to],
      subject: "Today in payments",
      headers: { "x-entity-ref-id": "2026-12-07" },
      ...(bounce ? { bounce } : {}),
    },
  };
}

const HARD_BOUNCE = { type: "Permanent", subType: "General", message: "Mailbox does not exist" };

function complaintEvent(to: string) {
  return {
    type: "email.complained",
    created_at: "2026-12-07T09:00:00.000Z",
    data: { email_id: "em_2", to: [to], subject: "Today in payments" },
  };
}

function subscriber(email: string, overrides: Record<string, unknown> = {}) {
  return {
    email,
    status: "active",
    unsubscribed_at: null,
    unsubscribe_reason: null,
    ...overrides,
  };
}

const subscribers = () => fake.state.tables.subscribers;
const analytics = () => fake.state.tables.email_analytics;

describe("POST /api/webhooks/resend", () => {
  beforeEach(() => {
    fake.state.tables.subscribers = [];
    fake.state.tables.email_analytics = [];
    fake.state.calls = [];
    fake.state.updateError = null;
    fake.state.insertError = null;
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("rejects an unsigned request without touching the database", async () => {
    subscribers().push(subscriber("reader@example.com"));

    const res = await POST(signedRequest(bounceEvent("reader@example.com", HARD_BOUNCE), { valid: false }));

    expect(res.status).toBe(401);
    expect(fake.state.calls).toEqual([]);
    expect(subscribers()[0].status).toBe("active");
  });

  it.each(["active", "pending"])("marks the subscriber bounced on a hard bounce (status %s)", async (status) => {
    subscribers().push(subscriber("reader@example.com", { status }));

    const res = await POST(signedRequest(bounceEvent("reader@example.com", HARD_BOUNCE)));

    expect(res.status).toBe(200);
    expect(subscribers()[0].status).toBe("bounced");
    expect(analytics()).toHaveLength(1);
    expect(analytics()[0]).toMatchObject({
      email: "reader@example.com",
      event_type: "bounced",
      newsletter_date: "2026-12-07",
    });
    // Status first, so a failed update is retried before any analytics row exists
    expect(fake.state.calls).toEqual(["update:subscribers", "insert:email_analytics"]);
  });

  it("matches the recipient case-insensitively and the bounce type case-insensitively", async () => {
    subscribers().push(subscriber("reader@example.com"));

    const res = await POST(
      signedRequest(bounceEvent("  Reader@Example.COM ", { ...HARD_BOUNCE, type: "permanent" }))
    );

    expect(res.status).toBe(200);
    expect(subscribers()[0].status).toBe("bounced");
  });

  it.each([
    ["Transient", { type: "Transient", subType: "MailboxFull", message: "Mailbox full" }],
    ["Undetermined", { type: "Undetermined", subType: "Undetermined", message: "Unknown" }],
    ["missing bounce details", undefined],
  ])("leaves the subscriber active on a non-permanent bounce (%s) but records analytics", async (_label, bounce) => {
    subscribers().push(subscriber("reader@example.com"));

    const res = await POST(signedRequest(bounceEvent("reader@example.com", bounce)));

    expect(res.status).toBe(200);
    expect(subscribers()[0].status).toBe("active");
    expect(fake.state.calls).toEqual(["insert:email_analytics"]);
    expect(analytics()[0]).toMatchObject({ event_type: "bounced" });
  });

  it("unsubscribes a subscriber who reports the email as spam", async () => {
    subscribers().push(subscriber("reader@example.com"));

    const res = await POST(signedRequest(complaintEvent("reader@example.com")));

    expect(res.status).toBe(200);
    expect(subscribers()[0]).toMatchObject({
      status: "unsubscribed",
      unsubscribe_reason: "spam_complaint",
    });
    expect(Number.isNaN(Date.parse(String(subscribers()[0].unsubscribed_at)))).toBe(false);
    expect(analytics()[0]).toMatchObject({ email: "reader@example.com", event_type: "complained" });
  });

  it("does not rewrite a subscriber who already unsubscribed or bounced", async () => {
    const earlier = "2026-11-01T00:00:00.000Z";
    subscribers().push(
      subscriber("left@example.com", {
        status: "unsubscribed",
        unsubscribed_at: earlier,
        unsubscribe_reason: "too_frequent",
      }),
      subscriber("dead@example.com", { status: "bounced" })
    );

    expect((await POST(signedRequest(complaintEvent("left@example.com")))).status).toBe(200);
    expect((await POST(signedRequest(bounceEvent("left@example.com", HARD_BOUNCE)))).status).toBe(200);
    expect((await POST(signedRequest(complaintEvent("dead@example.com")))).status).toBe(200);

    expect(subscribers()[0]).toMatchObject({
      status: "unsubscribed",
      unsubscribed_at: earlier,
      unsubscribe_reason: "too_frequent",
    });
    expect(subscribers()[1].status).toBe("bounced");
    expect(analytics()).toHaveLength(3);
  });

  it("is idempotent when Resend retries the same complaint", async () => {
    subscribers().push(subscriber("reader@example.com"));
    const event = complaintEvent("reader@example.com");

    expect((await POST(signedRequest(event))).status).toBe(200);
    const firstUnsubscribedAt = subscribers()[0].unsubscribed_at;
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect((await POST(signedRequest(event))).status).toBe(200);

    expect(subscribers()[0]).toMatchObject({
      status: "unsubscribed",
      unsubscribed_at: firstUnsubscribedAt,
      unsubscribe_reason: "spam_complaint",
    });
  });

  it("returns 500 without recording analytics when the status update fails, so the retry is clean", async () => {
    subscribers().push(subscriber("reader@example.com"));
    fake.state.updateError = "connection reset";

    const res = await POST(signedRequest(bounceEvent("reader@example.com", HARD_BOUNCE)));

    expect(res.status).toBe(500);
    expect(analytics()).toEqual([]);

    // Resend retries after the transient failure clears
    fake.state.updateError = null;
    const retry = await POST(signedRequest(bounceEvent("reader@example.com", HARD_BOUNCE)));

    expect(retry.status).toBe(200);
    expect(subscribers()[0].status).toBe("bounced");
    expect(analytics()).toHaveLength(1);
  });

  it("returns 500 when the analytics insert fails after the status update succeeded", async () => {
    subscribers().push(subscriber("reader@example.com"));
    fake.state.insertError = "relation does not exist";

    const res = await POST(signedRequest(complaintEvent("reader@example.com")));

    expect(res.status).toBe(500);
    expect(subscribers()[0].status).toBe("unsubscribed");
  });

  it("acknowledges a hard bounce for an address that is not a subscriber", async () => {
    const res = await POST(signedRequest(bounceEvent("stranger@example.com", HARD_BOUNCE)));

    expect(res.status).toBe(200);
    expect(subscribers()).toEqual([]);
    expect(analytics()[0]).toMatchObject({ email: "stranger@example.com", event_type: "bounced" });
  });

  it("does not change subscriber status for engagement events", async () => {
    subscribers().push(subscriber("reader@example.com"));

    const res = await POST(
      signedRequest({ type: "email.delivered", data: { to: ["reader@example.com"] } })
    );

    expect(res.status).toBe(200);
    expect(subscribers()[0].status).toBe("active");
    expect(fake.state.calls).toEqual(["insert:email_analytics"]);
    expect(analytics()[0]).toMatchObject({ event_type: "delivered" });
  });
});
