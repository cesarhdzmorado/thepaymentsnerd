import { beforeEach, describe, expect, it, vi } from "vitest";

const files = vi.hoisted(() => ({ config: "", calendar: "" }));

vi.mock("node:fs/promises", () => ({
  readFile: async (file: string) => {
    if (file.endsWith("config.yml")) {
      if (files.config) return files.config;
      throw new Error(`ENOENT: ${file}`);
    }
    if (file.endsWith("calendar.yml")) {
      if (files.calendar) return files.calendar;
      throw new Error(`ENOENT: ${file}`);
    }
    throw new Error(`ENOENT: ${file}`);
  },
}));

const CONFIG = `
current_trends:
  - name: "Stablecoins, Tokenized Money & Settlement"
    weight: 8
    signals: ["stablecoin", "GENIUS Act"]
  - name: "Real-Time Payments & Cross-Border Infrastructure"
    weight: 8
    signals: ["FedNow"]
`;

const CALENDAR = `
calendar:
  - date: 2026-12-31
    date_precision: day
    event: "Unconfirmed UPI deadline"
    trend: "Real-Time Payments & Cross-Border Infrastructure"
    confirmed: false
  - date: 2027-01-04
    date_precision: day
    event: "FedNow starts supporting the US leg of cross-border payments"
    trend: "Real-Time Payments & Cross-Border Infrastructure"
    confirmed: true
  - date: 2027-01-18
    date_precision: day
    event: "GENIUS Act takes effect"
    trend: "Stablecoins, Tokenized Money & Settlement"
    confirmed: true
`;

const STORY = { title: "Visa Settles in Stablecoins", body: "Visa expanded settlement." };

async function load() {
  vi.resetModules();
  return import("./emailTrends");
}

beforeEach(() => {
  files.config = CONFIG;
  files.calendar = CALENDAR;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("loadDailyEmailTrendExtras", () => {
  it("tags stories and lists confirmed milestones first", async () => {
    const { loadDailyEmailTrendExtras } = await load();
    const extras = await loadDailyEmailTrendExtras([STORY, { title: "Card fees rise", body: "Fees rose." }], "2026-12-27");
    expect(extras.storyTrends[0]?.map(({ slug }) => slug)).toEqual(["stablecoins-tokenized-money-settlement"]);
    expect(extras.storyTrends[1]).toEqual([]);
    expect(extras.comingUp.map(({ date, confirmed }) => ({ date, confirmed }))).toEqual([
      { date: "2027-01-04", confirmed: true },
      { date: "2027-01-18", confirmed: true },
      { date: "2026-12-31", confirmed: false },
    ]);
  });

  it("returns empty extras, and does not throw, when the YAML sources are missing or broken", async () => {
    const { loadDailyEmailTrendExtras } = await load();
    for (const config of ["", "current_trends: [oops"]) {
      files.config = config;
      files.calendar = "";
      await expect(loadDailyEmailTrendExtras([STORY], "2026-12-27")).resolves.toEqual({
        storyTrends: [[]],
        comingUp: [],
      });
    }
  });

  it("omits the rail when the calendar cannot be read, without dropping story tags", async () => {
    files.calendar = "";
    const { loadDailyEmailTrendExtras } = await load();
    const extras = await loadDailyEmailTrendExtras([STORY], "2026-12-27");
    expect(extras.storyTrends[0]?.[0]?.slug).toBe("stablecoins-tokenized-money-settlement");
    expect(extras.comingUp).toEqual([]);
  });
});
