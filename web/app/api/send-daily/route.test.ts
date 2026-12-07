import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({
  NextResponse: {
    json: (body: unknown, init?: { status?: number; headers?: Record<string, string> }) => ({
      status: init?.status ?? 200,
      headers: new Headers(init?.headers),
      json: async () => body,
    }),
  },
}));

const mockAuthorized = vi.fn();
const mockDeliverCampaign = vi.fn();
const mockFrom = vi.fn();

vi.mock("@/lib/cronAuth", () => ({
  isCronAuthorized: (...args: unknown[]) => mockAuthorized(...args),
}));
vi.mock("@/lib/emailDelivery", () => ({
  deliverCampaign: (...args: unknown[]) => mockDeliverCampaign(...args),
  makeCampaignContentHash: () => "a".repeat(64),
  registerCampaign: async (_key: string, _hash: string, subject: string) => subject,
}));
vi.mock("@/lib/emailTemplate", () => ({
  generateEmailSubject: vi.fn().mockResolvedValue("Subject"),
  generateDailyNewsletterEmail: vi.fn().mockResolvedValue("<p>Body</p>"),
}));
vi.mock("@/lib/emailTokens", () => ({ makeToken: () => "token" }));
vi.mock("@/lib/newsletterTag", () => import("../../../lib/newsletterTag"));
vi.mock("resend", () => ({ Resend: class {} }));
vi.mock("@/lib/supabaseAdmin", () => ({
  supabaseAdmin: { from: (...args: unknown[]) => mockFrom(...args) },
}));

vi.stubEnv("RESEND_API_KEY", "re_test");
vi.stubEnv("EMAIL_FROM", "newsletter@example.com");
vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.com");
vi.stubEnv("SUBSCRIBE_TOKEN_SECRET", "secret");

import { GET } from "./route";

function request() {
  return new Request("https://example.com/api/send-daily", {
    headers: { Authorization: "Bearer secret" },
  });
}

function mockQueries() {
  mockFrom.mockImplementation((table: string) => {
    if (table === "newsletters") {
      return {
        select: () => ({
          order: () => ({
            limit: () => ({
              single: async () => ({
                data: {
                  publication_date: "2026-12-06",
                  content: { news: [], curiosity: {}, whats_hot: [] },
                },
                error: null,
              }),
            }),
          }),
        }),
      };
    }
    return {
      select: () => ({
        eq: () => ({
          order: async () => ({
            data: [{
              id: "11111111-1111-4111-8111-111111111111",
              email: "reader@example.com",
              referral_code: "REF",
            }],
            error: null,
          }),
        }),
      }),
    };
  });
}

describe("GET /api/send-daily", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthorized.mockReturnValue(true);
    mockQueries();
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("returns 200 only when every recipient is durably accepted", async () => {
    mockDeliverCampaign.mockResolvedValue({
      ok: true,
      campaign: "daily:2026-12-06",
      total: 1,
      accepted: 1,
      acceptedNow: 1,
      alreadyAccepted: 0,
      failed: 0,
      deferred: 0,
      unconfirmed: 0,
    });

    const response = await GET(request());
    expect(response.status).toBe(200);
    expect((await response.json()).accepted).toBe(1);

    const delivery = mockDeliverCampaign.mock.calls[0][0];
    const email = await delivery.buildEmail(delivery.recipients[0]);
    expect(email.tags).toEqual([
      { name: "newsletter_date", value: "2026-12-06" },
    ]);
  });

  it("returns 502 and Retry-After for a partial failure", async () => {
    mockDeliverCampaign.mockResolvedValue({
      ok: false,
      campaign: "daily:2026-12-06",
      total: 2,
      accepted: 1,
      acceptedNow: 1,
      alreadyAccepted: 0,
      failed: 1,
      deferred: 0,
      unconfirmed: 0,
    });

    const response = await GET(request());
    expect(response.status).toBe(502);
    expect(response.headers.get("Retry-After")).toBe("900");
    expect((await response.json()).ok).toBe(false);
  });

  it("rejects an unauthorized request before reading subscriber data", async () => {
    mockAuthorized.mockReturnValue(false);

    const response = await GET(request());
    expect(response.status).toBe(401);
    expect(mockFrom).not.toHaveBeenCalled();
    expect(mockDeliverCampaign).not.toHaveBeenCalled();
  });
});
