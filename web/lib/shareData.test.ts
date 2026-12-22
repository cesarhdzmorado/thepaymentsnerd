import { describe, expect, it, vi } from "vitest";
import type { Newsletter } from "@/components/home/HomeSections";

const mocks = vi.hoisted(() => ({ getNewsletterByDate: vi.fn(), getRecentNewsletters: vi.fn(), getTrendArchive: vi.fn() }));
vi.mock("next/cache", () => ({ unstable_cache: (load: unknown) => load }));
vi.mock("@/lib/newsletters", () => mocks);
vi.mock("@/lib/trendArchive", () => ({ getTrendArchive: mocks.getTrendArchive, loadStoryTrends: vi.fn() }));

import { curiosityCard, loadStudio, storyCard, trendCard } from "./shareData";
import { buildTrendArchive, parseTrends } from "./trends";

const newsletter = (date: string, fact?: string): Newsletter => ({
  publication_date: date,
  content: {
    news: [1, 2].map((n) => ({ title: `Story ${n}`, body: "Body.", source: { name: "PYMNTS", url: "https://example.com" } })),
    curiosity: { text: fact ?? "" },
  },
});

describe("share card records", () => {
  it("numbers stories as the site does and shows at most two trends", () => {
    const trends = ["a", "b", "c"].map((label) => ({ slug: label, name: label, label }));
    expect(storyCard(newsletter("2026-12-22"), 2, trends)).toMatchObject({ story: 2, total: 2, title: "Story 2", sourceName: "PYMNTS", trends: ["a", "b"] });
    expect(storyCard(newsletter("2026-12-22"), 3)).toBeNull();
  });

  it("keeps an irregular citation off the fact", () => {
    const fact = "Western Union introduced its money transfer in 1871. It moved information. Historical source: Britannica, https://example.com/wu.";
    expect(curiosityCard(newsletter("2026-10-17", fact))).toMatchObject({
      year: "1871", hook: "Western Union introduced its money transfer in 1871.", sourceName: "Britannica",
    });
  });

  it("leaves out a year that belongs to a later sentence", () => {
    expect(curiosityCard(newsletter("2026-11-17", "Instant is not always settled. Faster Payments launched in 2008."))?.year).toBeNull();
    expect(curiosityCard(newsletter("2026-11-17"))).toBeNull();
  });

  it("gives a trend 12 weeks of coverage and the date, not a countdown, of what is next", () => {
    const trends = parseTrends(
      "current_trends:\n  - name: Pix\n    public_summary: Pix is an instant-payment system.\n    signals: [pix]\n",
      "calendar:\n  - {date: 2026-01-05, event: Past, trend: Pix}\n  - {date: 2027-01-01, date_precision: quarter, event: Rules, trend: Pix}\n",
    );
    const card = trendCard(buildTrendArchive(trends, []), "pix", new Date("2026-12-22T09:00:00Z"));
    expect(card?.weekly).toHaveLength(12);
    expect(card?.overview).toBe("Pix is an instant-payment system.");
    expect(card?.next).toEqual({ date: "Q1 2027", status: "expected", event: "Rules" });
  });
});

describe("loadStudio", () => {
  it("adds the issue a link asks for, in date order, and survives missing trends", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.getRecentNewsletters.mockResolvedValue([newsletter("2026-12-22"), newsletter("2026-12-21", "In 1971, banks linked up.")]);
    mocks.getNewsletterByDate.mockResolvedValue(newsletter("2026-03-02"));
    mocks.getTrendArchive.mockRejectedValue(new Error("no config"));

    const studio = await loadStudio("2026-03-02");
    expect(studio.issues.map(({ date }) => date)).toEqual(["2026-12-22", "2026-12-21", "2026-03-02"]);
    expect(studio.issues.map(({ curiosityDraft }) => Boolean(curiosityDraft))).toEqual([false, true, false]);
    expect(studio.issues[0].stories.map(({ title }) => title)).toEqual(["Story 1", "Story 2"]);
    expect(studio.issues[0].stories[0].draft.reply).toBe("Story 1\n\nBody.");
    expect(studio.issues[0].stories[0].draft.post).toMatch(/^Story 1\n\nBody\.\n\nhttps:\S+share_story$/);
    expect(studio.trends).toEqual([]);

    mocks.getNewsletterByDate.mockClear();
    await loadStudio("2026-12-21");
    expect(mocks.getNewsletterByDate).not.toHaveBeenCalled();
  });
});
