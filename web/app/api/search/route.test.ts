import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const getTrendArchive = vi.hoisted(() => vi.fn());
vi.mock("@/lib/trendArchive", () => ({ getTrendArchive }));

import { buildSearchIndex, buildTrendArchive, normalizeIssue } from "@/lib/trends";
import { GET } from "./route";

const get = (query: string) => GET(new NextRequest(`https://example.com/api/search${query}`));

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
});
