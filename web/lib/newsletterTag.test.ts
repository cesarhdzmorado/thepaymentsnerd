import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { newsletterDateTags, readNewsletterDate } from "./newsletterTag";

describe("newsletterDateTags", () => {
  let consoleWarn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("tags daily and analysis sends with the edition id", () => {
    expect(newsletterDateTags("2026-12-04")).toEqual([{ name: "newsletter_date", value: "2026-12-04" }]);
    expect(newsletterDateTags("analysis-2026-03-06")).toEqual([
      { name: "newsletter_date", value: "analysis-2026-03-06" },
    ]);
    expect(consoleWarn).not.toHaveBeenCalled();
  });

  it("sends untagged, with a warning, when the value would make Resend reject the send", () => {
    // What `analysis-${date}` becomes when gray-matter parses an unquoted YAML date.
    const fromDateObject = `analysis-${new Date("2026-03-06T00:00:00Z")}`;

    for (const value of [fromDateObject, "2026/12/04", "", "x".repeat(257), null, undefined]) {
      expect(newsletterDateTags(value)).toBeUndefined();
    }
    expect(consoleWarn).toHaveBeenCalledTimes(6);
  });
});

describe("readNewsletterDate", () => {
  it("reads the tag when tags are keyed by name", () => {
    expect(readNewsletterDate({ tags: { newsletter_date: "2026-12-04", other: "x" } })).toBe("2026-12-04");
  });

  it("reads the tag when tags arrive as a { name, value } array", () => {
    expect(
      readNewsletterDate({
        tags: [
          { name: "other", value: "x" },
          { name: "newsletter_date", value: "analysis-2026-03-06" },
        ],
      })
    ).toBe("analysis-2026-03-06");
  });

  it("prefers the tag over the header", () => {
    expect(
      readNewsletterDate({ tags: { newsletter_date: "2026-12-04" }, headers: { "x-entity-ref-id": "2026-01-01" } })
    ).toBe("2026-12-04");
  });

  it("falls back to the x-entity-ref-id header", () => {
    expect(readNewsletterDate({ tags: { other: "x" }, headers: { "x-entity-ref-id": "2026-12-04" } })).toBe(
      "2026-12-04"
    );
  });

  it("returns null when neither carries a usable value", () => {
    expect(readNewsletterDate({})).toBeNull();
    expect(readNewsletterDate({ tags: { newsletter_date: "" } })).toBeNull();
    expect(readNewsletterDate({ tags: [null, { name: "newsletter_date", value: 20261204 }] })).toBeNull();
    expect(readNewsletterDate({ tags: "newsletter_date", headers: { "x-entity-ref-id": 1 } })).toBeNull();
  });
});
