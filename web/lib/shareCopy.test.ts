import { describe, expect, it } from "vitest";
import {
  buildXPostDraft,
  buildXPostDrafts,
  buildXReply,
  clampLines,
  excerptLines,
  fitHeadline,
  HEADLINE_TRACKING,
  monoColumns,
  parseShareRequest,
  placeLink,
  shareCardPath,
  shareDestination,
  shareFileName,
  shareStudioPath,
  splitSentences,
  wrapLines,
  X_POST_LIMIT,
  xIntentUrl,
  xPostLength,
  type ShareCard,
} from "./shareCopy";

const DATE = "2026-12-22";
const STORY = {
  kind: "story", date: DATE, story: 1, total: 5, title: "Bridge Gets OCC Clearance",
  body: "The OCC cleared it. More follows.", sourceName: "PYMNTS", trends: ["stablecoins"],
} satisfies ShareCard;
const ISSUE = { kind: "issue", date: DATE, titles: ["Bridge Gets OCC Clearance", "b", "c", "d", "e"] } satisfies ShareCard;
const TREND = {
  kind: "trend", slug: "digital-euro-retail-cbdc", name: "Digital Euro & Retail CBDC", total: 42, latestDate: DATE, weekly: [1, 2],
  next: { date: "15 Jan 2027", status: "confirmed", event: "ECB progress report" },
  overview: "The digital euro is a retail central-bank money project. It is not a stablecoin.",
} satisfies ShareCard;
const CURIOSITY = {
  kind: "curiosity", date: DATE, year: "1971", country: { code: "US", name: "united states" },
  hook: "Banks linked their computers.", sourceName: "Federal Reserve History",
} satisfies ShareCard;
const CARDS: ShareCard[] = [STORY, ISSUE, TREND, CURIOSITY];
const LONG = "Interoperable settlement infrastructure, with a clause or two, and then some more words ".repeat(8).trim();

describe("buildXPostDraft", () => {
  it("says what happened, for each kind, and leaves the link out by default", () => {
    expect(buildXPostDraft(STORY)).toBe("Bridge Gets OCC Clearance\n\nThe OCC cleared it.");
    expect(buildXPostDraft(ISSUE)).toBe(
      "Payments briefing, 22 December 2026.\n\nBridge Gets OCC Clearance\n\nFour more stories in the issue, sources linked.",
    );
    expect(buildXPostDraft(TREND)).toBe("Digital Euro & Retail CBDC\n\nThe digital euro is a retail central-bank money project.");
    expect(buildXPostDraft(CURIOSITY)).toBe("1971. Banks linked their computers.");
  });

  it("ends in the tagged link when the link goes in the post", () => {
    for (const card of CARDS) {
      expect(buildXPostDraft(card, "post")).toBe(`${buildXPostDraft(card, "reply")}\n\n${shareDestination(card)}`);
      expect(buildXPostDrafts(card)).toEqual({ reply: buildXPostDraft(card, "reply"), post: buildXPostDraft(card, "post") });
    }
  });

  it("stays within 280 as X counts, with the whole link, however long the record", () => {
    const long: ShareCard[] = [
      { ...STORY, title: LONG, body: LONG },
      { ...STORY, body: LONG },
      { ...STORY, title: "x".repeat(400) },
      { ...STORY, title: "Cars.com €5 → ".repeat(40), body: "" },
      { ...ISSUE, titles: [LONG, LONG] },
      { ...TREND, name: LONG, overview: LONG },
      { ...CURIOSITY, hook: LONG },
    ];
    for (const card of [...CARDS, ...long]) {
      expect(xPostLength(buildXPostDraft(card, "reply"))).toBeLessThanOrEqual(X_POST_LIMIT);
      const linked = buildXPostDraft(card, "post");
      expect(xPostLength(linked)).toBeLessThanOrEqual(X_POST_LIMIT);
      expect(linked.endsWith(`\n\n${shareDestination(card)}`)).toBe(true);
    }
  });

  it("cuts the sentence, never the headline, and drops it when too little would be left", () => {
    const title = "A Headline of an Ordinary Length for This Newsletter, Seventy or So Long";
    const [head, line] = buildXPostDraft({ ...STORY, title, body: LONG }).split("\n\n");
    expect(head).toBe(title);
    expect(line).toMatch(/^Interoperable settlement .*[a-z]…$/);
    expect(buildXPostDraft({ ...STORY, title: LONG.slice(0, 220).trim(), body: LONG })).toBe(LONG.slice(0, 220).trim());
  });

  it("carries no emoji or hashtag over from the record", () => {
    expect(buildXPostDraft({ ...STORY, title: "🚀 Bridge ships #stablecoins 🇺🇸", body: "" })).toBe("Bridge ships stablecoins");
  });

  it("does not say a year twice", () => {
    expect(buildXPostDraft({ ...CURIOSITY, hook: "The first ATM opened in 1971." })).toBe("The first ATM opened in 1971.");
  });
});

describe("link placement", () => {
  const url = shareDestination(STORY);

  it("writes the reply that carries the link", () => {
    expect(buildXReply(STORY)).toBe(
      "Full breakdown: https://www.thepaymentsnerd.co/issues/2026-12-22?utm_source=x&utm_medium=social&utm_campaign=share_story",
    );
  });

  it("moves the link without touching edited words", () => {
    expect(placeLink("My words", url, "post")).toBe(`My words\n\n${url}`);
    expect(placeLink(`My words\n\n${url}`, url, "post")).toBe(`My words\n\n${url}`);
    expect(placeLink(`My words\n\n${url}`, url, "reply")).toBe("My words");
    expect(placeLink(`Before ${url} after`, url, "reply")).toBe("Before\n\nafter");
    expect(placeLink("My words ", url, "reply")).toBe("My words ");
    expect(placeLink("", url, "post")).toBe(url);
  });
});

describe("xPostLength", () => {
  // Expected values are those of X's own twitter-text library.
  it.each([
    ["", 0],
    ["Félix “moves” – fast", 20],
    [shareDestination(STORY), 23],
    [`a\n\n${shareDestination(TREND)}`, 26],
    ["https://a.com https://b.com/c?d=e", 47],
    ["(http://a.co/x).", 26],
    ["Cars.com’s deal", 30],
    ["foo.co.uk/bar baz", 27],
    ["The U.S. paid $1.5 million, a.b@c.com", 37],
    ["cut…", 5],
    ["€5", 3],
    ["👩‍💻🇺🇸👍🏽", 6],
  ])("counts %j as %i", (text, length) => {
    expect(xPostLength(text)).toBe(length);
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
