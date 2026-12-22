import { beforeEach, describe, expect, it, vi } from "vitest";

const files = vi.hoisted(() => ({ config: "" }));
const getPublicationDates = vi.hoisted(() => vi.fn());
const getNewsletterRowsForMonth = vi.hoisted(() => vi.fn());

vi.mock("node:fs/promises", () => ({
  readFile: async (file: string) => {
    if (file.endsWith("config.yml") && files.config) return files.config;
    throw new Error(`ENOENT: ${file}`);
  },
}));
vi.mock("next/cache", () => ({ unstable_cache: (load: () => unknown) => load }));
vi.mock("@/lib/newsletters", () => ({ getPublicationDates, getNewsletterRowsForMonth }));

const CONFIG = `
current_trends:
  - name: "Stablecoins, Tokenized Money & Settlement"
    weight: 8
    signals: ["stablecoin"]
`;
const STORY = { title: "Visa Settles in Stablecoins", body: "Visa expanded settlement." };

async function load() {
  // A fresh module per test: the archive is remembered between calls.
  vi.resetModules();
  return import("./trendArchive");
}

beforeEach(() => {
  files.config = CONFIG;
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.unstubAllEnvs();
  getPublicationDates.mockReset().mockResolvedValue(["2026-12-01"]);
  getNewsletterRowsForMonth.mockReset().mockResolvedValue([{ publication_date: "2026-12-01", content: { news: [STORY] } }]);
});

describe("getTrendArchive", () => {
  it("rejects when no trends load, without reading the archive or remembering the failure", async () => {
    const { getTrendArchive, getPageArchive } = await load();
    files.config = "";
    await expect(getTrendArchive()).rejects.toThrow("No tracked trends");
    await expect(getPageArchive()).rejects.toThrow("No tracked trends");
    expect(getPublicationDates).not.toHaveBeenCalled();

    files.config = CONFIG;
    const { archive } = await getTrendArchive();
    expect(archive.trends).toHaveLength(1);
    expect(archive.storiesByTrend.get("stablecoins-tokenized-money-settlement")).toHaveLength(1);
  });

  it("remembers a good load", async () => {
    const { getTrendArchive } = await load();
    await getTrendArchive();
    await getTrendArchive();
    expect(getPublicationDates).toHaveBeenCalledTimes(1);
  });

  it("lets a build finish without trends, so a bad file cannot block the daily deploy", async () => {
    vi.stubEnv("NEXT_PHASE", "phase-production-build");
    files.config = "";
    const { getPageArchive } = await load();
    expect((await getPageArchive()).trends).toEqual([]);
  });
});

describe("loadStoryTrends", () => {
  it("links stories from the definitions alone", async () => {
    const { loadStoryTrends } = await load();
    expect(await loadStoryTrends([STORY, { title: "Card fees rise" }])).toEqual([
      [{ slug: "stablecoins-tokenized-money-settlement", name: "Stablecoins, Tokenized Money & Settlement", label: "stablecoins" }],
      [],
    ]);
    expect(getPublicationDates).not.toHaveBeenCalled();
  });

  it("gives no links, and does not throw, when the definitions are missing or broken", async () => {
    const { loadStoryTrends } = await load();
    for (const config of ["", "current_trends: [oops"]) {
      files.config = config;
      expect((await loadStoryTrends([STORY])).flat()).toEqual([]);
    }
    // Not even for input that is not a list of stories.
    expect(await loadStoryTrends(null as unknown as unknown[])).toEqual([]);
  });
});
