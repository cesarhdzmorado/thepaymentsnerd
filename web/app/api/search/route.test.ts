import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const getTrendArchive = vi.hoisted(() => vi.fn());
vi.mock("@/lib/trendArchive", () => ({ getTrendArchive }));

import { buildSearchIndex, buildTrendArchive, normalizeIssue } from "@/lib/trends";
import { GET } from "./route";

const get = (query: string, ip?: string) =>
  GET(new NextRequest(`https://example.com/api/search${query}`, ip ? { headers: { "x-forwarded-for": `${ip}, 10.0.0.1` } } : undefined));

describe("GET /api/search", () => {
  beforeEach(() => {
    const news = Array.from({ length: 30 }, (_, index) => ({ title: `Pix story ${index}`, body: "Body.", source: "PYMNTS" }));
    const issue = normalizeIssue({ publication_date: "2026-12-01", content: { news } });
    const index = buildSearchIndex(buildTrendArchive([], issue ? [issue] : []));
    getTrendArchive.mockReset().mockResolvedValue({ search: () => index });
  });

  it("returns a bounded, cacheable result list", async () => {
    const response = await get("?q=%20PIX%20");
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("s-maxage=900");
    expect(body).toMatchObject({ ok: true, query: "pix" });
    expect(body.results).toHaveLength(20);
    expect(body.results[0]).toMatchObject({ kind: "story", href: "/issues/2026-12-01", source: "PYMNTS" });
  });

  it("answers a missing or one-letter query without loading the archive", async () => {
    for (const query of ["", "?q=", "?q=p", "?q=%28%29"]) {
      expect(await (await get(query)).json()).toMatchObject({ ok: true, results: [] });
    }
    expect(getTrendArchive).not.toHaveBeenCalled();
  });

  it("reports a failed load without caching or leaking it", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    getTrendArchive.mockRejectedValue(new Error("db password"));
    const response = await get("?q=pix");
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(JSON.stringify(await response.json())).not.toContain("password");
  });

  it("limits each address to 60 searches a minute", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-22T09:00:00Z") });
    try {
      for (let i = 0; i < 60; i += 1) expect((await get(`?q=pix${i}`, "203.0.113.7")).status).toBe(200);
      getTrendArchive.mockClear();

      const limited = await get("?q=another", "203.0.113.7");
      expect(limited.status).toBe(429);
      expect(limited.headers.get("cache-control")).toBe("no-store");
      expect(limited.headers.get("retry-after")).toBe("60");
      expect(await limited.json()).toMatchObject({ ok: false });
      expect(getTrendArchive).not.toHaveBeenCalled();

      expect((await get("?q=pix", "203.0.113.8")).status).toBe(200);
      vi.advanceTimersByTime(60_000);
      expect((await get("?q=pix", "203.0.113.7")).status).toBe(200);
    } finally {
      vi.useRealTimers();
    }
  });
});
