import { describe, expect, it } from "vitest";
import {
  buildXPostDraft,
  clampLines,
  excerptLines,
  fitHeadline,
  HEADLINE_TRACKING,
  monoColumns,
  parseShareRequest,
  shareCardPath,
  shareDestination,
  shareFileName,
  shareStudioPath,
  splitSentences,
  wrapLines,
  X_POST_LIMIT,
  xIntentUrl,
  type ShareCard,
} from "./shareCopy";

const DATE = "2026-12-22";
const STORY: ShareCard = {
  kind: "story", date: DATE, story: 1, total: 5, title: "Bridge Gets OCC Clearance",
  body: "The OCC cleared it. More follows.", sourceName: "PYMNTS", trends: ["stablecoins"],
};
const ISSUE: ShareCard = { kind: "issue", date: DATE, titles: ["Bridge Gets OCC Clearance", "b", "c", "d", "e"] };
const TREND: ShareCard = {
  kind: "trend", slug: "digital-euro-retail-cbdc", name: "Digital Euro & Retail CBDC", total: 42, latestDate: DATE, weekly: [1, 2],
  next: { date: "15 Jan 2027", status: "confirmed", event: "ECB progress report" },
};
const CURIOSITY: ShareCard = {
  kind: "curiosity", date: DATE, year: "1971", country: { code: "US", name: "united states" },
  hook: "Banks linked their computers.", sourceName: "Federal Reserve History",
};
const CARDS = [STORY, ISSUE, TREND, CURIOSITY];
const LONG = "Interoperable settlement infrastructure, with a clause or two, and then some more words ".repeat(8).trim();

describe("buildXPostDraft", () => {
  it("writes each kind from its record, ending in the link", () => {
    expect(buildXPostDraft(STORY)).toBe(
      `Bridge Gets OCC Clearance\n\nThe OCC cleared it.\n\nStory 1 of 5, 22 December 2026. Source: PYMNTS.\n\n${shareDestination(STORY)}`,
    );
    expect(buildXPostDraft(ISSUE)).toBe(
      `Payments briefing, 22 December 2026.\n\nBridge Gets OCC Clearance\n\nFour more stories inside, sources linked.\n\n${shareDestination(ISSUE)}`,
    );
    expect(buildXPostDraft(TREND)).toBe(
      `Digital Euro & Retail CBDC\n\nNext: ECB progress report, 15 Jan 2027 (confirmed).\n\n42 stories tracked, latest 22 December 2026.\n\n${shareDestination(TREND)}`,
    );
    expect(buildXPostDraft(CURIOSITY)).toBe(
      `1971. Banks linked their computers.\n\nSource: Federal Reserve History\n\n${shareDestination(CURIOSITY)}`,
    );
  });

  it("stays within 280 characters and keeps the whole link, however long the record", () => {
    const long: ShareCard[] = [
      { ...STORY, title: LONG, body: LONG, sourceName: LONG },
      { ...ISSUE, titles: [LONG, LONG] },
      { ...TREND, name: LONG, next: { date: "Q1 2027", status: "expected", event: LONG } },
      { ...CURIOSITY, hook: LONG, sourceName: LONG },
      { ...STORY, title: "x".repeat(400) },
    ];
    for (const card of [...CARDS, ...long]) {
      const draft = buildXPostDraft(card);
      expect(draft.length).toBeLessThanOrEqual(X_POST_LIMIT);
      expect(draft.endsWith(`\n\n${shareDestination(card)}`)).toBe(true);
    }
  });

  it("drops extras before it cuts the headline", () => {
    const title = "A Headline of an Ordinary Length for This Newsletter, Seventy or So Long";
    expect(buildXPostDraft({ ...STORY, title, body: LONG })).toBe(
      `${title}\n\nStory 1 of 5, 22 December 2026. Source: PYMNTS.\n\n${shareDestination(STORY)}`,
    );
  });

  it("carries no emoji or hashtag over from the record", () => {
    const text = buildXPostDraft({ ...STORY, title: "🚀 Bridge ships #stablecoins 🇺🇸", body: "" }).split("\n\n")[0];
    expect(text).toBe("Bridge ships stablecoins");
  });

  it("does not say a year twice", () => {
    expect(buildXPostDraft({ ...CURIOSITY, hook: "The first ATM opened in 1971." })).toMatch(/^The first ATM opened in 1971\./);
  });
});

describe("share links", () => {
  it("tags the canonical page with the kind of card", () => {
    const issue = "https://www.thepaymentsnerd.co/issues/2026-12-22?utm_source=x&utm_medium=social&utm_campaign=share_";
    expect(CARDS.map(shareDestination)).toEqual([
      `${issue}story`,
      `${issue}issue`,
      "https://www.thepaymentsnerd.co/trends/digital-euro-retail-cbdc?utm_source=x&utm_medium=social&utm_campaign=share_trend",
      `${issue}curiosity`,
    ]);
  });

  it("round-trips a draft through the X intent URL", () => {
    const draft = buildXPostDraft(TREND);
    const url = new URL(xIntentUrl(draft));
    expect(url.origin + url.pathname).toBe("https://x.com/intent/tweet");
    expect(url.searchParams.get("text")).toBe(draft);
  });

  it("names the studio, the image and the file", () => {
    const story = { kind: "story", date: DATE, story: 1 } as const;
    expect(shareStudioPath(story)).toBe("/share?kind=story&date=2026-12-22&story=1");
    expect(shareCardPath({ kind: "trend", slug: "bnpl" }, { format: "portrait", theme: "light" })).toBe(
      "/api/share-card?kind=trend&slug=bnpl&format=portrait&theme=light",
    );
    expect(shareFileName(story, { format: "square", theme: "dark" })).toBe("tpn-2026-12-22-story-01-square.png");
    expect(shareFileName({ kind: "curiosity", date: DATE }, { format: "landscape", theme: "light" })).toBe("tpn-2026-12-22-curiosity-landscape-light.png");
    expect(shareFileName({ kind: "trend", slug: "bnpl" }, { format: "square", theme: "dark" })).toBe("tpn-trend-bnpl-square.png");
  });

  it("builds image URLs the endpoint accepts", () => {
    for (const card of CARDS) {
      const path = shareCardPath(card, { format: "square", theme: "dark" });
      expect(parseShareRequest(new URL(path, "https://example.com").searchParams)).toMatchObject({ ok: true, target: { kind: card.kind } });
    }
  });
});

describe("line breaking", () => {
  it("splits sentences without breaking on abbreviations or decimals", () => {
    expect(splitSentences("JPMorgan Chase & Co. paid $1.5 million. The U.S. Treasury agreed. “Done.” Next.")).toEqual([
      "JPMorgan Chase & Co. paid $1.5 million.",
      "The U.S. Treasury agreed.",
      "“Done.”",
      "Next.",
    ]);
  });

  it("never sets a line wider than the measure", () => {
    for (const line of wrapLines(`${LONG} ${"z".repeat(70)}`, 20)) expect(line.length).toBeLessThanOrEqual(20);
    expect(wrapLines("通達通達通達", 4)).toEqual(["通達", "通達", "通達"]);
  });

  it("marks cut text, and does not end it on a joining word", () => {
    expect(clampLines("one two three", 20, 1)).toEqual(["one two three"]);
    expect(clampLines("plans beyond an application or conditional approval", 30, 1)).toEqual(["plans beyond an application…"]);
  });

  it("prefers whole sentences in an excerpt", () => {
    expect(excerptLines("Short one. A second sentence that is far too long to fit here.", 20, 1)).toEqual(["Short one."]);
    expect(excerptLines("", 20, 3)).toEqual([]);
  });

  it("fits a headline to its box and shrinks before it cuts", () => {
    const box = { width: 936, sizes: [80, 64, 52], maxLines: 5, maxHeight: 400, leading: 1.14 };
    for (const text of ["Short", LONG.slice(0, 106), LONG]) {
      const { fontSize, lines } = fitHeadline(text, box);
      expect(lines.length * fontSize * box.leading).toBeLessThanOrEqual(box.maxHeight);
      for (const line of lines) expect(line.length).toBeLessThanOrEqual(monoColumns(box.width, fontSize, HEADLINE_TRACKING));
    }
    expect(fitHeadline("Short", box)).toEqual({ fontSize: 80, lines: ["Short"] });
    expect(fitHeadline(LONG.slice(0, 106), box).lines.join(" ")).toBe(LONG.slice(0, 106).trim());
    expect(fitHeadline(LONG, box).lines.at(-1)).toMatch(/…$/);
  });
});
