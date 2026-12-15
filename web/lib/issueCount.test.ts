import { describe, expect, it, vi } from "vitest";
import { getPublishedIssueCount, resolvePublishedIssueCount } from "./issueCount";

describe("published issue count", () => {
  it("keeps a real non-negative integer from the newsletters table", () => {
    expect(resolvePublishedIssueCount(0)).toBe(0);
    expect(resolvePublishedIssueCount(181)).toBe(181);
  });

  it("returns null when the count is missing or not a usable total", () => {
    expect(resolvePublishedIssueCount(null)).toBeNull();
    expect(resolvePublishedIssueCount(undefined)).toBeNull();
    expect(resolvePublishedIssueCount(Number.NaN)).toBeNull();
    expect(resolvePublishedIssueCount(-1)).toBeNull();
    expect(resolvePublishedIssueCount(1.5)).toBeNull();
  });

  it("returns the count when the archive query succeeds", async () => {
    await expect(getPublishedIssueCount(async () => ({ count: 181, error: null }))).resolves.toBe(181);
  });

  it("returns null when the query errors, so the homepage does not invent a total", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(
      getPublishedIssueCount(async () => ({ count: 180, error: { message: "permission denied" } })),
    ).resolves.toBeNull();
    await expect(
      getPublishedIssueCount(async () => {
        throw new Error("network down");
      }),
    ).resolves.toBeNull();
    error.mockRestore();
  });
});
