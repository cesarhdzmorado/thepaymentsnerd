import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getNewsletterByDate: vi.fn(), getTrendArchive: vi.fn(), loadStoryTrends: vi.fn() }));
vi.mock("@/lib/newsletters", () => ({ getNewsletterByDate: mocks.getNewsletterByDate, getRecentNewsletters: vi.fn() }));
vi.mock("@/lib/trendArchive", () => ({ getTrendArchive: mocks.getTrendArchive, loadStoryTrends: mocks.loadStoryTrends }));

import nextConfig from "../../../next.config";
import { SHARE_FORMATS } from "@/lib/shareCopy";
import { buildTrendArchive, normalizeIssue, parseTrends } from "@/lib/trends";
import { GET } from "./route";

const DATE = "2026-12-22";
const news = Array.from({ length: 5 }, (_, index) => ({
  title: `Stablecoin settlement story ${index + 1}`,
  body: "A bank settled in stablecoins. It matters.",
  source: { name: "PYMNTS", url: "https://example.com" },
}));
const content = { news, curiosity: { text: "In 1971, the U.S. linked bank computers. It still matters. Source: Fed — https://example.com" } };

const get = (query: string, ip?: string) =>
  GET(new NextRequest(`https://example.com/api/share-card?${query}`, ip ? { headers: { "x-forwarded-for": `${ip}, 10.0.0.1` } } : undefined));

/** Width and height from the PNG header. */
async function pngSize(response: Response) {
  const bytes = Buffer.from(await response.arrayBuffer());
  expect(bytes.subarray(1, 4).toString()).toBe("PNG");
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

beforeEach(() => {
  const trends = parseTrends("current_trends:\n  - name: Stablecoins\n    signals: [stablecoin]\n");
  const issue = normalizeIssue({ publication_date: DATE, content });
  mocks.getTrendArchive.mockReset().mockResolvedValue({ archive: buildTrendArchive(trends, issue ? [issue] : []) });
  mocks.loadStoryTrends.mockReset().mockResolvedValue(news.map(() => [{ slug: "stablecoins", name: "Stablecoins", label: "stablecoins" }]));
  mocks.getNewsletterByDate.mockReset().mockImplementation(async (date: string) => (date === DATE ? { publication_date: DATE, content } : null));
});

describe("GET /api/share-card", () => {
  it.each([
    ["story", `kind=story&date=${DATE}&story=5`],
    ["issue", `kind=issue&date=${DATE}`],
    ["trend", "kind=trend&slug=stablecoins"],
    ["curiosity", `kind=curiosity&date=${DATE}`],
  ])("draws a %s card in every format and theme", async (_kind, query) => {
    for (const [format, size] of Object.entries(SHARE_FORMATS)) {
      for (const theme of ["dark", "light"]) {
        const response = await get(`${query}&format=${format}&theme=${theme}`);
        expect(response.status).toBe(200);
        expect(response.headers.get("content-type")).toBe("image/png");
        expect(response.headers.get("cache-control")).toBe("public, max-age=300, s-maxage=3600, stale-while-revalidate=86400");
        expect(await pngSize(response)).toEqual(size);
      }
    }
  }, 30_000);

  it("defaults to a dark square", async () => {
    const response = await get(`kind=story&date=${DATE}&story=1`);
    expect(response.headers.get("content-disposition")).toBe('inline; filename="tpn-2026-12-22-story-01-square.png"');
    expect(await pngSize(response)).toEqual({ width: 1080, height: 1080 });
  });

  it.each([
    "",
    "kind=poster",
    "kind=toString",
    `kind=issue&date=${DATE}&format=gif`,
    `kind=issue&date=${DATE}&format=constructor`,
    `kind=issue&date=${DATE}&theme=neon`,
    "kind=issue",
    "kind=issue&date=22-12-2026",
    "kind=issue&date=2026-02-30",
    `kind=story&date=${DATE}`,
    `kind=story&date=${DATE}&story=0`,
    `kind=story&date=${DATE}&story=-1`,
    `kind=story&date=${DATE}&story=1.5`,
    `kind=story&date=${DATE}&story=one`,
    "kind=trend",
    "kind=trend&slug=../../etc/passwd",
    // Nothing from the URL is ever drawn, and one card has one address.
    `kind=issue&date=${DATE}&title=Injected`,
    `kind=issue&date=${DATE}&story=1`,
    `kind=issue&date=${DATE}&date=2026-12-21`,
  ])("rejects %j without loading or caching anything", async (query) => {
    const response = await get(query);
    expect(response.status).toBe(400);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toMatchObject({ ok: false });
    expect(mocks.getNewsletterByDate).not.toHaveBeenCalled();
    expect(mocks.getTrendArchive).not.toHaveBeenCalled();
  });

  it.each(["kind=issue&date=2026-12-20", `kind=story&date=${DATE}&story=6`, "kind=curiosity&date=2026-12-20", "kind=trend&slug=unknown"])(
    "answers 404 for %s",
    async (query) => {
      const response = await get(query);
      expect(response.status).toBe(404);
      expect(response.headers.get("cache-control")).toBe("no-store");
    },
  );

  it("answers 404 when the issue has no fact", async () => {
    mocks.getNewsletterByDate.mockResolvedValue({ publication_date: DATE, content: { news } });
    expect((await get(`kind=curiosity&date=${DATE}`)).status).toBe(404);
  });

  it("reports a failed load without caching or leaking it", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.getTrendArchive.mockRejectedValue(new Error("db password"));
    const response = await get("kind=trend&slug=stablecoins");
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.text()).not.toContain("password");
  });

  it("limits each address to 30 cards a minute", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-22T09:00:00Z"), toFake: ["Date"] });
    try {
      // Missing issues count too, and are quick to answer.
      for (let i = 0; i < 30; i += 1) expect((await get("kind=issue&date=2026-12-20", "203.0.113.7")).status).toBe(404);
      mocks.getNewsletterByDate.mockClear();

      const limited = await get(`kind=issue&date=${DATE}`, "203.0.113.7");
      expect(limited.status).toBe(429);
      expect(limited.headers.get("cache-control")).toBe("no-store");
      expect(limited.headers.get("retry-after")).toBe("60");
      expect(mocks.getNewsletterByDate).not.toHaveBeenCalled();

      expect((await get("kind=issue&date=2026-12-20", "203.0.113.8")).status).toBe(404);
      vi.setSystemTime(new Date("2026-12-22T09:01:00Z"));
      expect((await get(`kind=issue&date=${DATE}`, "203.0.113.7")).status).toBe(200);
    } finally {
      vi.useRealTimers();
    }
  });

  it("ships the fonts and trend sources with the function", () => {
    const includes = nextConfig.outputFileTracingIncludes ?? {};
    for (const file of ["./fonts/**/*", "../ai/config.yml", "../ai/calendar.yml"]) expect(includes["/api/share-card"]).toContain(file);
    for (const file of ["../ai/config.yml", "../ai/calendar.yml"]) expect(includes["/share"]).toContain(file);
  });
});
