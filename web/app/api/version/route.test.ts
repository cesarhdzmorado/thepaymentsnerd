import { afterEach, describe, expect, it } from "vitest";
import { GET } from "./route";

describe("GET /api/version", () => {
  const prev = process.env.VERCEL_GIT_COMMIT_SHA;
  afterEach(() => {
    if (prev === undefined) delete process.env.VERCEL_GIT_COMMIT_SHA;
    else process.env.VERCEL_GIT_COMMIT_SHA = prev;
  });

  it("returns the deployed commit, uncached", async () => {
    process.env.VERCEL_GIT_COMMIT_SHA = "abc123";
    const res = await GET();
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({ ok: true, commit: "abc123" });
  });

  it("returns null when the commit is unknown", async () => {
    delete process.env.VERCEL_GIT_COMMIT_SHA;
    const res = await GET();
    expect(await res.json()).toEqual({ ok: true, commit: null });
  });
});
