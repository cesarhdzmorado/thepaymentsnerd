import { describe, expect, it, vi } from "vitest";
import { getPublishedIssueCount, resolvePublishedIssueCount, type NewslettersCountClient } from "./issueCount";

function clientReturning(result: { count: number | null; error: { message: string } | null } | Error): {
  client: NewslettersCountClient;
  calls: { table: string; columns: string; options: { count: "exact"; head: true } }[];
} {
  const calls: { table: string; columns: string; options: { count: "exact"; head: true } }[] = [];
  const client: NewslettersCountClient = {
    from(table) {
      return {
        select(columns, options) {
          calls.push({ table, columns, options });
          if (result instanceof Error) throw result;
          return Promise.resolve(result);
        },
      };
    },
  };
  return { client, calls };
}

describe("published issue count", () => {
  it("keeps a real non-negative integer from the newsletters table", () => {
    expect(resolvePublishedIssueCount(0)).toBe(0);
    expect(resolvePublishedIssueCount(525)).toBe(525);
  });

  it("returns null when the count is missing or not a usable total", () => {
    expect(resolvePublishedIssueCount(null)).toBeNull();
    expect(resolvePublishedIssueCount(undefined)).toBeNull();
    expect(resolvePublishedIssueCount(Number.NaN)).toBeNull();
    expect(resolvePublishedIssueCount(-1)).toBeNull();
    expect(resolvePublishedIssueCount(1.5)).toBeNull();
  });

  it("counts newsletters with one exact head query on publication_date", async () => {
    const { client, calls } = clientReturning({ count: 525, error: null });
    await expect(getPublishedIssueCount(client)).resolves.toBe(525);
    expect(calls).toEqual([
      {
        table: "newsletters",
        columns: "publication_date",
        options: { count: "exact", head: true },
      },
    ]);
  });

  it("returns null when the query errors, so neither page invents a total", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const denied = clientReturning({ count: 180, error: { message: "permission denied" } });
    await expect(getPublishedIssueCount(denied.client)).resolves.toBeNull();
    const failed = clientReturning(new Error("network down"));
    await expect(getPublishedIssueCount(failed.client)).resolves.toBeNull();
    error.mockRestore();
  });
});
