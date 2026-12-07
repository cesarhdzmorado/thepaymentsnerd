import { beforeEach, describe, expect, it, vi } from "vitest";

const mockRpc = vi.fn();

vi.mock("@/lib/supabaseAdmin", () => ({
  supabaseAdmin: { rpc: (...args: unknown[]) => mockRpc(...args) },
}));

import {
  deliverCampaign,
  makeCampaignContentHash,
  makeIdempotencyKey,
  registerCampaign,
} from "./emailDelivery";

const recipients = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    email: "First@Example.com",
    referralCode: "ONE",
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    email: "second@example.com",
    referralCode: null,
  },
];

function sender(results: Array<unknown>) {
  const send = vi.fn();
  for (const result of results) send.mockResolvedValueOnce(result);
  return { resend: { emails: { send } }, send };
}

function successfulLedger() {
  mockRpc.mockImplementation((name: string) => {
    if (name === "claim_email_delivery") {
      return Promise.resolve({ data: [{ outcome: "claimed", attempt_count: 1 }], error: null });
    }
    return Promise.resolve({ data: true, error: null });
  });
}

describe("email delivery identity", () => {
  beforeEach(() => {
    mockRpc.mockReset();
  });

  it("makes a stable provider idempotency key", () => {
    const recipient = recipients[0].id;
    expect(makeIdempotencyKey("daily:2026-12-06", recipient)).toBe(
      makeIdempotencyKey("daily:2026-12-06", recipient)
    );
    expect(makeIdempotencyKey("daily:2026-12-06", recipient)).not.toBe(
      makeIdempotencyKey("daily:2026-12-07", recipient)
    );
  });

  it("hashes campaign content deterministically", () => {
    expect(makeCampaignContentHash({ title: "One" })).toBe(
      makeCampaignContentHash({ title: "One" })
    );
    expect(makeCampaignContentHash({ title: "One" })).not.toBe(
      makeCampaignContentHash({ title: "Two" })
    );
  });

  it("reuses the first registered subject for identical campaign content", async () => {
    mockRpc.mockResolvedValue({
      data: [{ subject: "First subject", content_matches: true }],
      error: null,
    });

    await expect(
      registerCampaign("daily:2026-12-06", "a".repeat(64), "New proposal")
    ).resolves.toBe("First subject");
  });

  it("rejects changed content under an existing campaign key", async () => {
    mockRpc.mockResolvedValue({
      data: [{ subject: "First subject", content_matches: false }],
      error: null,
    });

    await expect(
      registerCampaign("daily:2026-12-06", "b".repeat(64), "First subject")
    ).rejects.toThrow("already exists with different content");
  });
});

describe("deliverCampaign", () => {
  beforeEach(() => {
    mockRpc.mockReset();
  });

  it("records provider acceptance and reports a complete campaign", async () => {
    successfulLedger();
    const { resend, send } = sender([
      { data: { id: "email-1" }, error: null },
      { data: { id: "email-2" }, error: null },
    ]);

    const summary = await deliverCampaign({
      campaignKey: "daily:2026-12-06",
      recipients,
      resend,
      delayMs: 0,
      buildEmail: async (recipient) => ({
        from: "sender@example.com",
        to: recipient.email,
        subject: "Subject",
        html: "<p>Body</p>",
      }),
    });

    expect(summary).toMatchObject({
      ok: true,
      total: 2,
      accepted: 2,
      acceptedNow: 2,
      alreadyAccepted: 0,
      failed: 0,
      deferred: 0,
      unconfirmed: 0,
    });
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[0][1].idempotencyKey).toMatch(/^tpn-[0-9a-f]{64}$/);
    expect(mockRpc).toHaveBeenCalledWith(
      "accept_email_delivery",
      expect.objectContaining({ p_resend_email_id: "email-1" })
    );
  });

  it("skips recipients already accepted by the durable ledger", async () => {
    mockRpc.mockResolvedValue({
      data: [{ outcome: "accepted", attempt_count: 1 }],
      error: null,
    });
    const { resend, send } = sender([]);

    const summary = await deliverCampaign({
      campaignKey: "daily:2026-12-06",
      recipients: recipients.slice(0, 1),
      resend,
      delayMs: 0,
      buildEmail: vi.fn(),
    });

    expect(summary).toMatchObject({ ok: true, accepted: 1, alreadyAccepted: 1 });
    expect(send).not.toHaveBeenCalled();
  });

  it("reports a provider partial failure as incomplete and records it", async () => {
    successfulLedger();
    const { resend } = sender([
      { data: { id: "email-1" }, error: null },
      { data: null, error: { message: "rate limited for second@example.com" } },
    ]);

    const summary = await deliverCampaign({
      campaignKey: "daily:2026-12-06",
      recipients,
      resend,
      delayMs: 0,
      buildEmail: async (recipient) => ({
        from: "sender@example.com",
        to: recipient.email,
        subject: "Subject",
        html: "<p>Body</p>",
      }),
    });

    expect(summary).toMatchObject({
      ok: false,
      accepted: 1,
      acceptedNow: 1,
      failed: 1,
    });
    expect(summary.errors?.[0]).toMatchObject({
      phase: "provider",
      error: "rate limited for [redacted-email]",
    });
    expect(mockRpc).toHaveBeenCalledWith(
      "fail_email_delivery",
      expect.objectContaining({ p_error: "rate limited for [redacted-email]" })
    );
  });

  it("retries only the failed recipient and keeps the same provider key", async () => {
    const states = new Map<string, "accepted" | "failed" | "sending">();
    mockRpc.mockImplementation((name: string, args: Record<string, string>) => {
      const id = args.p_subscriber_id;
      if (name === "claim_email_delivery") {
        const state = states.get(id);
        if (state === "accepted") {
          return Promise.resolve({ data: [{ outcome: "accepted", attempt_count: 1 }], error: null });
        }
        states.set(id, "sending");
        return Promise.resolve({ data: [{ outcome: "claimed", attempt_count: 1 }], error: null });
      }
      if (name === "accept_email_delivery") states.set(id, "accepted");
      if (name === "fail_email_delivery") states.set(id, "failed");
      return Promise.resolve({ data: true, error: null });
    });

    const first = sender([
      { data: { id: "email-1" }, error: null },
      { data: null, error: { message: "temporary" } },
    ]);
    const second = sender([{ data: { id: "email-2" }, error: null }]);
    const params = {
      campaignKey: "daily:2026-12-06",
      recipients,
      delayMs: 0,
      buildEmail: async (recipient: (typeof recipients)[number]) => ({
        from: "sender@example.com",
        to: recipient.email,
        subject: "Subject",
        html: "<p>Body</p>",
      }),
    };

    const firstSummary = await deliverCampaign({ ...params, resend: first.resend });
    const secondSummary = await deliverCampaign({ ...params, resend: second.resend });

    expect(firstSummary).toMatchObject({ ok: false, accepted: 1, failed: 1 });
    expect(secondSummary).toMatchObject({
      ok: true,
      accepted: 2,
      acceptedNow: 1,
      alreadyAccepted: 1,
    });
    expect(second.send).toHaveBeenCalledOnce();
    expect(second.send.mock.calls[0][0].to).toBe("second@example.com");
    expect(second.send.mock.calls[0][1].idempotencyKey).toBe(
      first.send.mock.calls[1][1].idempotencyKey
    );
  });

  it("reports an overlapping in-flight claim as deferred without sending", async () => {
    mockRpc.mockResolvedValue({
      data: [{ outcome: "busy", attempt_count: 1 }],
      error: null,
    });
    const { resend, send } = sender([]);

    const summary = await deliverCampaign({
      campaignKey: "daily:2026-12-06",
      recipients: recipients.slice(0, 1),
      resend,
      delayMs: 0,
      buildEmail: vi.fn(),
    });

    expect(summary).toMatchObject({ ok: false, deferred: 1, accepted: 0 });
    expect(send).not.toHaveBeenCalled();
  });

  it("does not call provider acceptance complete when the ledger write fails", async () => {
    mockRpc.mockImplementation((name: string) => {
      if (name === "claim_email_delivery") {
        return Promise.resolve({ data: [{ outcome: "claimed", attempt_count: 1 }], error: null });
      }
      return Promise.resolve({ data: false, error: null });
    });
    const { resend, send } = sender([{ data: { id: "email-1" }, error: null }]);

    const summary = await deliverCampaign({
      campaignKey: "daily:2026-12-06",
      recipients: recipients.slice(0, 1),
      resend,
      delayMs: 0,
      buildEmail: async (recipient) => ({
        from: "sender@example.com",
        to: recipient.email,
        subject: "Subject",
        html: "<p>Body</p>",
      }),
    });

    expect(send).toHaveBeenCalledOnce();
    expect(summary).toMatchObject({ ok: false, unconfirmed: 1, accepted: 0 });
    expect(summary.errors?.[0].phase).toBe("ledger");
  });
});
