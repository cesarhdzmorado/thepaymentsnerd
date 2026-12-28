import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildSearchIndex,
  buildTrendArchive,
  comingUpMilestones,
  compileTrends,
  daysBetween,
  inlineTrendName,
  mergeIssues,
  milestoneCountdown,
  milestoneDateLabel,
  milestoneStatus,
  normalizeIssue,
  normalizeSource,
  parseMilestones,
  parseTrends,
  parseYaml,
  publicTrendCopy,
  relatedTrends,
  searchArchive,
  searchSnippet,
  shortTrendName,
  slugifyTrend,
  splitMilestones,
  storyTrends,
  subscribeHeading,
  tagStory,
  trendStats,
  type ArchiveIssue,
  type TrendMilestone,
} from "./trends";
import { TREND_RULES } from "./trendRules";

const CONFIG = `
newsletters:
  - url: "https://example.com/private-feed.rss"
current_trends:
  - name: "Digital Euro & Retail CBDC"
    weight: 7
    description: "A retail central-bank money project."
    signals: ["digital euro"]
  - name: "Stablecoins, Tokenized Money & Settlement"
    weight: 8
    status: active
    description: "Stablecoins are moving into payments. Boilerplate caveats are not evidence."
    signals: ["stablecoin", "GENIUS Act"]
    companies_to_watch: ["Circle"]
    watch_for: "Issuer licensing; settlement costs; and reserve economics. ISO 20022 counts only when an edition shows a cutover."
`;

const CALENDAR = `
calendar:
  - date: 2027-01-18
    date_precision: day
    event: "GENIUS Act takes effect"
    trend: "Stablecoins, Tokenized Money & Settlement"
    region: US
    source_url: "https://www.fdic.gov/rule"
    confirmed: true
    notes: "Internal note"
  - date: "2027-01-01"
    date_precision: quarter
    event: "Rules expected"
    trend: "Stablecoins, Tokenized Money & Settlement"
    source_url: "javascript:alert(1)"
  - date: 2027-13-45
    event: "Impossible date"
    trend: "Stablecoins, Tokenized Money & Settlement"
  - date: 2027-02-01
    date_precision: fortnight
    event: "Unknown precision"
    trend: "Stablecoins, Tokenized Money & Settlement"
  - "not a mapping"
`;

const live = (file: string) => readFileSync(path.join(__dirname, "../../ai", file), "utf-8");
const liveTrends = parseTrends(live("config.yml"), live("calendar.yml"));
const compiled = compileTrends(liveTrends);
const tags = (title: string, summary = "") => tagStory({ title, summary }, compiled).map(({ slug }) => slug);

const FRAUD = "payment-fraud-trust-digital-identity";
const REAL_TIME = "real-time-payments-cross-border-infrastructure";
const STABLECOINS = "stablecoins-tokenized-money-settlement";
const WALLETS = "digital-wallets-checkout-competition";
const REGULATION = "eu-uk-payments-regulation";
const AGENTIC = "agentic-commerce-autonomous-payments";
const BNPL = "bnpl-embedded-credit";

describe("trend YAML", () => {
  beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => {}));
  afterEach(() => void vi.restoreAllMocks());

  it("parses themes into slugged definitions, heaviest first", () => {
    const [stablecoins, euro] = parseTrends(CONFIG, CALENDAR);
    expect(stablecoins).toMatchObject({ slug: STABLECOINS, shortName: "Stablecoins", weight: 8, companies: ["Circle"] });
    expect(euro).toMatchObject({ slug: "digital-euro-retail-cbdc", status: "active", milestones: [], watchFor: [] });
  });

  it("does not publish sentences that brief the agents", () => {
    const [stablecoins] = parseTrends(CONFIG);
    expect(stablecoins.overview).toBe("Stablecoins are moving into payments.");
    expect(stablecoins.watchFor).toEqual(["Issuer licensing", "settlement costs", "reserve economics"]);
    expect(publicTrendCopy("For the next edition, look for coverage of the vote.")).toBe("");
  });

  it("drops sentences that open with an instruction, and only those", () => {
    for (const sentence of [
      "Judge adoption by recurring payment usage rather than issuance.",
      "Track merchant pricing.",
      "Focus on live volumes.",
      "Cover the vote and its consequences.",
      "Watch for the final rule.",
      "Look for production volumes.",
      "Treat pilots as early signals.",
      "Do not lead with token prices.",
      "Don’t repeat last week’s figures.",
      "Always separate announced volumes from settled ones.",
      "When a pilot launches, judge it by repeat usage.",
      "Adoption is early; judge it by repeat usage.",
      "The market is early, so treat pilots with care.",
      "Announced pilots must be separated from production usage.",
    ]) {
      expect(publicTrendCopy(`Wallets are growing. ${sentence} Banks are responding.`), sentence).toBe("Wallets are growing. Banks are responding.");
    }
    for (const sentence of [
      "Check fraud is rising.",
      "Track records matter in licensing.",
      "Use cases are widening.",
      "Follow-on funding has slowed.",
      "Never before have wallets grown so quickly.",
      "Coverage is widening, and monitoring costs are falling.",
      "In Europe, coverage of instant payments is close to complete.",
      "Regulators judge firms by outcomes.",
    ]) {
      expect(publicTrendCopy(sentence)).toBe(sentence);
    }
  });

  it("prefers the public copy, and falls back per field", () => {
    const trend = (fields: string) =>
      parseTrends(`current_trends:\n  - name: "Digital Euro"\n    description: "A project. Judge it by the text."\n    watch_for: "Fees; and track pilots."\n${fields}`)[0];
    expect(trend("")).toMatchObject({ overview: "A project.", watchFor: ["Fees"] });
    // Written for readers, so it is published as it stands.
    expect(trend('    public_summary: "Track it here. Every edition."\n')).toMatchObject({ overview: "Track it here. Every edition.", watchFor: ["Fees"] });
    expect(trend('    public_watch_for: "Holding limits; and fees."\n')).toMatchObject({ overview: "A project.", watchFor: ["Holding limits", "fees"] });
    for (const empty of ['""', "", "[]"]) {
      expect(trend(`    public_summary: ${empty}\n    public_watch_for: ${empty}\n`)).toMatchObject({ overview: "A project.", watchFor: ["Fees"] });
    }
  });

  it("does not say payment twice in the subscribe heading", () => {
    expect(subscribeHeading("stablecoins")).toBe("get daily updates on stablecoins and payments");
    expect(subscribeHeading("payment fraud")).toBe("get daily updates on payment fraud");
    expect(subscribeHeading("real-time payments")).toBe("get daily updates on real-time payments");
    expect(subscribeHeading("EU/UK Payments regulation")).toBe("get daily updates on EU/UK Payments regulation");
    expect(subscribeHeading("repayment plans")).toBe("get daily updates on repayment plans and payments");
  });

  it("returns an empty list for missing, malformed or wrongly shaped input", () => {
    for (const raw of ["", "# only a comment", "current_trends: [unclosed", "current_trends: text", "- a\n- b", "current_trends:\n  - weight: 3\n  - 7\n  - name: ''"]) {
      expect(parseTrends(raw, CALENDAR)).toEqual([]);
    }
    expect(parseYaml("a: [1")).toBeNull();
    // The same bad document must fail the same way twice.
    expect(parseYaml("a: [1")).toBeNull();
  });

  it("keeps trends when only the calendar is broken", () => {
    expect(parseTrends(CONFIG, "calendar: [oops").map((trend) => trend.milestones)).toEqual([[], []]);
  });

  it("accepts a document start marker and ignores duplicate names", () => {
    expect(parseTrends(`---${CONFIG}  - name: "Digital Euro & Retail CBDC"\n    weight: 1\n`)).toHaveLength(2);
  });

  it("reads bare and quoted dates, and drops invalid calendar rows", () => {
    const rows = parseMilestones(CALENDAR).get("Stablecoins, Tokenized Money & Settlement");
    expect(rows).toEqual([
      { date: "2027-01-01", endDate: "2027-03-31", precision: "quarter", event: "Rules expected", region: null, sourceUrl: null, confirmed: false },
      { date: "2027-01-18", endDate: "2027-01-18", precision: "day", event: "GENIUS Act takes effect", region: "US", sourceUrl: "https://www.fdic.gov/rule", confirmed: true },
    ]);
  });

  it("derives slugs and names", () => {
    expect(slugifyTrend("EU/UK Payments Regulation")).toBe(REGULATION);
    expect(slugifyTrend("  Pix Automático & Co.  ")).toBe("pix-automatico-co");
    expect(shortTrendName("Payment Fraud, Trust & Digital Identity")).toBe("Payment Fraud");
    expect(inlineTrendName("Real-Time Payments")).toBe("real-time payments");
    expect(inlineTrendName("EU/UK Payments Regulation")).toBe("EU/UK payments regulation");
    expect(inlineTrendName("BNPL")).toBe("BNPL");
  });
});

describe("live ai/*.yml", () => {
  it("yields trends that are ready to publish", () => {
    expect(liveTrends.length).toBeGreaterThan(0);
    expect(new Set(liveTrends.map(({ slug }) => slug)).size).toBe(liveTrends.length);
    for (const trend of liveTrends) {
      expect(trend.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(trend.signals.length).toBeGreaterThan(0);
      expect(trend.overview).not.toBe("");
      expect(`${trend.overview} ${trend.watchFor.join(" ")}`).not.toMatch(/\bedition\b|review window|boilerplate|caveat/i);
      expect(`${trend.overview} ${trend.watchFor.join(". ")}`).not.toMatch(/(?:^|[.;] )(?:judge|track|focus on|cover|watch|look for|treat)\b/i);
      // An overview is evergreen. A dated event belongs in ai/calendar.yml.
      expect(trend.overview).not.toMatch(/\b\d{1,2} (?:January|February|March|April|May|June|July|August|September|October|November|December)\b/);
      expect(`trend:${trend.slug}`.length).toBeLessThanOrEqual(64); // /api/subscribe cuts the source there
    }
  });
});

describe("historical issue shapes", () => {
  const story = { title: "Visa moves", body: "It moved." };

  it("reads every stored source shape", () => {
    expect(normalizeSource({ name: "PYMNTS", url: "https://www.pymnts.com/a" })).toEqual({ name: "PYMNTS", url: "https://www.pymnts.com/a" });
    expect(normalizeSource("PYMNTS.com")).toEqual({ name: "PYMNTS.com", url: null });
    expect(normalizeSource("https://www.bankingdive.com/news/x/1/")).toEqual({ name: "bankingdive.com", url: "https://www.bankingdive.com/news/x/1/" });
    expect(normalizeSource("Payments Dive - https://www.paymentsdive.com/news/x/")).toEqual({ name: "Payments Dive", url: "https://www.paymentsdive.com/news/x/" });
    expect(normalizeSource(undefined)).toEqual({ name: null, url: null });
    expect(normalizeSource(null, "https://example.com/a")).toEqual({ name: "example.com", url: "https://example.com/a" });
  });

  it("never keeps a source link that is not http(s)", () => {
    expect(normalizeSource({ name: "X", url: "javascript:alert(1)" }).url).toBeNull();
    expect(normalizeSource({ name: "X", url: "not a url" }).url).toBeNull();
  });

  it("normalises the 2025 and current layouts to the same story", () => {
    const old = normalizeIssue({ publication_date: "2025-07-01", content: { news: [{ ...story, source: "Finextra" }], curiosity: { text: "x" } } });
    expect(old).toEqual({
      date: "2025-07-01",
      perspective: null,
      stories: [{ id: "2025-07-01-1", date: "2025-07-01", title: "Visa moves", summary: "It moved.", sourceName: "Finextra", sourceUrl: null }],
    });
    const current = normalizeIssue({ publication_date: "2026-12-01T00:00:00Z", content: { perspective: " Why. ", news: [{ ...story, source: { name: "A", url: "https://a.com/" } }] } });
    expect(current).toMatchObject({ date: "2026-12-01", perspective: "Why.", stories: [{ sourceUrl: "https://a.com/" }] });
  });

  it("accepts stringified content, a bare array and older key names", () => {
    expect(normalizeIssue({ publication_date: "2025-07-01", content: JSON.stringify({ news: [story] }) })?.stories).toHaveLength(1);
    expect(normalizeIssue({ publication_date: "2025-07-01", content: [story] })?.stories).toHaveLength(1);
    expect(normalizeIssue({ publication_date: "2025-07-01", content: { stories: [{ headline: "H", summary: "S", link: "https://a.com/x" }] } })?.stories[0]).toMatchObject({
      title: "H", summary: "S", sourceName: "a.com", sourceUrl: "https://a.com/x",
    });
  });

  it("skips unusable rows and stories instead of failing", () => {
    for (const row of [null, "x", {}, { publication_date: "2026-02-30", content: { news: [story] } }, { publication_date: "2026-01-01", content: null }, { publication_date: "2026-01-01", content: "{bad" }, { publication_date: "2026-01-01", content: { news: "none" } }]) {
      expect(normalizeIssue(row)).toBeNull();
    }
    const issue = normalizeIssue({ publication_date: "2026-01-01", content: { news: [null, "text", { body: "no title" }, { title: "  " }, story, { ...story, title: "VISA moves!" }, { title: "No body" }] } });
    expect(issue?.stories.map(({ title }) => title)).toEqual(["Visa moves", "No body"]);
  });

  it("strips internal verification notes", () => {
    const issue = normalizeIssue({ publication_date: "2026-01-01", content: { news: [{ title: "Deal closes", body: "The deal closed. Terms remain unverified." }] } });
    expect(issue?.stories[0].summary).toBe("The deal closed.");
  });

  it("orders issues newest first and keeps a repeated headline at its first date", () => {
    const issue = (date: string, ...titles: string[]): ArchiveIssue => ({
      date, perspective: null,
      stories: titles.map((title, index) => ({ id: `${date}-${index}`, date, title, summary: "", sourceName: null, sourceUrl: null })),
    });
    const merged = mergeIssues([issue("2026-01-02", "Same Story", "New"), issue("2026-01-01", "Same story")]);
    expect(merged.map(({ date, stories }) => [date, stories.map(({ title }) => title)])).toEqual([
      ["2026-01-02", ["New"]],
      ["2026-01-01", ["Same story"]],
    ]);
  });
});

describe("story tagging", () => {
  it("tags from headline signals, aliases, plurals and hyphen variants", () => {
    expect(tags("Banks Eye Stablecoins for Settlement")).toEqual([STABLECOINS]);
    expect(tags("Circle Expands USDC Reach")).toEqual([STABLECOINS]);
    expect(tags("Mollie Adds Buy Now, Pay Later at Checkout")).toEqual([BNPL]);
    expect(tags("TrueLayer Grows Pay-by-Bank Volume")).toEqual(["open-banking-embedded-finance-infrastructure"]);
    expect(tags("New Data Breaches Hit Processors")).toEqual([FRAUD]);
    expect(tags("Brazil Extends PIX AUTOMATICO to Salary Accounts")).toEqual([REAL_TIME]);
  });

  it("can apply several trends to one story", () => {
    expect(tags("Yellow Card Adds Pix Access and Stablecoin Payouts").sort()).toEqual([REAL_TIME, STABLECOINS].sort());
  });

  it("matches whole words only", () => {
    expect(tags("Pixel Phones Get a New Camera")).toEqual([]);
    expect(tags("Upitered Growth at a Fraudulently Named Startup")).toEqual([]);
    expect(tags("Scampi Exporter Lists in Milan")).toEqual([]);
  });

  it("does not inflect proper nouns", () => {
    expect(tags("Apple Pays $500M to Settle Claim")).toEqual([]);
    expect(tags("Google Pays Merchants for Data")).toEqual([]);
    expect(tags("Apple Pay’s Next Act")).toEqual([WALLETS]);
  });

  it("does not match a phrase across a sentence break", () => {
    const [matcher] = [compileTrends([{ slug: "x", signals: ["pay later"] }], {})];
    expect(tagStory({ title: "T", summary: "Intro. They pay. Later they pay. Later still." }, matcher)).toEqual([]);
  });

  it("never tags on a company name alone", () => {
    expect(tags("Stripe and Visa Expand in Japan", "Stripe, Visa, Mastercard, PayPal and Klarna will expand.")).toEqual([]);
  });

  it("counts the opening sentence but not one mention in the closing commentary", () => {
    expect(tags("Visa Debuts a Platform", "Visa launched a fraud detection tool. Banks will adopt it.")).toEqual([FRAUD]);
    expect(tags("Visa Debuts a Platform", "Visa launched a platform for U.S. banks. Institutions may reduce fraud losses.")).toEqual([]);
    expect(tagStory({ title: "Visa Debuts a Platform", summary: "Visa launched a platform. It targets fraud. Scams are the second focus." }, compiled)).toEqual([
      { slug: FRAUD, strength: "body" },
    ]);
  });

  it("requires EU or UK context for interchange stories", () => {
    expect(tags("UK Tribunal Rules on Interchange Fees")).toContain(REGULATION);
    expect(tags("Illinois Postpones Interchange Fee Cap", "Illinois delayed the cap.")).not.toContain(REGULATION);
  });

  it("requires commerce context for AI agents", () => {
    expect(tags("AI Agents Start Making Purchases")).toEqual([AGENTIC]);
    expect(tags("Bank Rolls Out AI Agents for Audit Memos", "Staff will draft memos faster.")).toEqual([]);
  });

  it("ignores legal and regulatory breaches", () => {
    expect(tags("CFPB Settles With Lender", "The lender settled over breaches of the Military Lending Act.")).toEqual([]);
  });

  it("orders tags by where the evidence was found", () => {
    const result = tagStory({ title: "FedNow Adds Banks", summary: "The rail will carry stablecoin payouts." }, compiled);
    expect(result).toEqual([{ slug: REAL_TIME, strength: "headline" }, { slug: STABLECOINS, strength: "lede" }]);
  });

  it("tags a trend with no curated rules from its signals, and copes with none", () => {
    const custom = compileTrends([{ slug: "quantum-payments", signals: ["quantum key"] }, { slug: "empty", signals: [] }]);
    expect(custom).toHaveLength(1);
    expect(tagStory({ title: "Quantum Keys Reach Card Networks", summary: "" }, custom)).toEqual([{ slug: "quantum-payments", strength: "headline" }]);
    expect(tagStory({ title: "", summary: "" }, custom)).toEqual([]);
  });

  it("treats punctuation in terms literally", () => {
    const custom = compileTrends([{ slug: "x", signals: ["C++ (beta)", "a.*b"] }], {});
    expect(tagStory({ title: "Anything between a and b", summary: "" }, custom)).toEqual([]);
  });
});

describe("trend links on a story", () => {
  const slugs = (story: unknown, limit?: number) => storyTrends([story], liveTrends, limit)[0].map(({ slug }) => slug);

  it("uses the archive's tags, with a label for the pill", () => {
    const story = { title: "Klarna and Visa Test Stablecoin Refunds", body: "The buy now, pay later firm will settle in USDC." };
    const issue = normalizeIssue({ publication_date: "2026-12-01", content: { news: [story] } });
    const archived = buildTrendArchive(liveTrends, issue ? [issue] : []).stories[0].tags.map(({ slug }) => slug);
    expect(slugs(story)).toEqual(archived);
    expect(storyTrends([story], liveTrends)[0]).toEqual([
      { slug: STABLECOINS, name: "Stablecoins, Tokenized Money & Settlement", label: "stablecoins" },
      { slug: BNPL, name: "BNPL & Embedded Credit", label: "BNPL" },
    ]);
  });

  it("keeps the strongest three", () => {
    const story = {
      title: "Stablecoin Fraud Hits BNPL",
      body: "Apple Pay and Pix were also affected in an open banking breach.",
    };
    expect(tagStory({ title: story.title, summary: story.body }, compiled).length).toBeGreaterThan(3);
    expect(slugs(story).sort()).toEqual([BNPL, FRAUD, STABLECOINS].sort());
    expect(slugs(story, 1)).toHaveLength(1);
  });

  it("stays in story order and gives none for a miss, an odd shape or no definitions", () => {
    const hit = { headline: "Stablecoin rules land" };
    expect(storyTrends([null, "text", { title: "Card fees rise" }, hit], liveTrends).map((links) => links.length)).toEqual([0, 0, 0, 1]);
    expect(storyTrends([hit], [])).toEqual([[]]);
    expect(storyTrends([], liveTrends)).toEqual([]);
  });
});

describe("coverage statistics", () => {
  const now = new Date("2026-12-22T23:30:00Z");
  const on = (...dates: string[]) => dates.map((date) => ({ date }));

  it("splits the last 30 days from the 30 before at the day boundary", () => {
    const stats = trendStats(on("2026-12-22", "2026-11-23", "2026-11-22", "2026-10-24", "2026-10-23"), now);
    expect(stats).toMatchObject({ total: 5, last30: 2, prior30: 2, momentum: "steady", latestDate: "2026-12-22" });
  });

  it("fills trailing seven-day buckets, oldest first", () => {
    expect(trendStats(on("2026-12-22", "2026-12-16", "2026-12-15", "2026-12-08", "2026-12-01", "2025-01-01"), now, 4).weekly).toEqual([1, 1, 1, 2]);
  });

  it("needs a real change to call a direction", () => {
    const many = (count: number, date: string) => Array.from({ length: count }, () => ({ date }));
    const direction = (recent: number, before: number) => trendStats([...many(recent, "2026-12-20"), ...many(before, "2026-11-01")], now).momentum;
    expect(direction(0, 0)).toBe("quiet");
    expect(direction(1, 0)).toBe("steady");
    expect(direction(2, 0)).toBe("rising");
    expect(direction(18, 17)).toBe("steady");
    expect(direction(3, 10)).toBe("cooling");
  });

  it("handles no stories and ignores future dates in the windows", () => {
    expect(trendStats([], now, 3)).toEqual({ total: 0, last30: 0, prior30: 0, momentum: "quiet", weekly: [0, 0, 0], latestDate: null });
    expect(trendStats(on("2026-12-23"), now, 2).weekly).toEqual([0, 0]);
  });
});

describe("milestones", () => {
  const make = (date: string, precision: TrendMilestone["precision"] = "day", confirmed = true, endDate = date): TrendMilestone => ({
    date, endDate, precision, confirmed, event: `${date} ${precision}`, region: null, sourceUrl: null,
  });
  const quarter = make("2027-01-01", "quarter", false, "2027-03-31");

  it("counts down whole UTC days", () => {
    const late = new Date("2026-12-22T23:59:00Z");
    expect(milestoneCountdown(make("2026-12-22"), late)).toBe("today");
    expect(milestoneCountdown(make("2026-12-23"), late)).toBe("tomorrow");
    expect(milestoneCountdown(make("2027-01-18"), late)).toBe("in 27 days");
    expect(milestoneCountdown(make("2026-12-21"), late)).toBe("passed");
    expect(daysBetween("2027-03-27", "2027-03-29")).toBe(2); // across a DST change
  });

  it("stays approximate for months and quarters", () => {
    expect(milestoneCountdown(quarter, new Date("2026-12-22T00:00:00Z"))).toBe("within 2 weeks");
    expect(milestoneCountdown(quarter, new Date("2027-02-10T00:00:00Z"))).toBe("this quarter");
    expect(milestoneCountdown(quarter, new Date("2027-04-01T00:00:00Z"))).toBe("passed");
    expect(milestoneCountdown(make("2027-05-01", "month", false, "2027-05-31"), new Date("2027-04-01T00:00:00Z"))).toBe("in ~4 weeks");
    expect(milestoneCountdown(make("2027-07-01", "quarter", false, "2027-09-30"), new Date("2026-12-22T00:00:00Z"))).toBe("in ~6 months");
  });

  it("uses the radar's date and status wording", () => {
    expect(milestoneDateLabel(make("2027-01-04"))).toBe("4 Jan 2027");
    expect(milestoneDateLabel(make("2027-05-01", "month"))).toBe("May 2027");
    expect(milestoneDateLabel(make("2027-10-01", "quarter"))).toBe("Q4 2027");
    expect(milestoneStatus({ confirmed: true, precision: "day" })).toBe("confirmed");
    expect(milestoneStatus({ confirmed: false, precision: "day" })).toBe("planned");
    expect(milestoneStatus({ confirmed: false, precision: "quarter" })).toBe("expected");
  });

  it("keeps a quarter upcoming until it ends, behind dated events inside it", () => {
    const dated = make("2027-02-01");
    const { past, upcoming } = splitMilestones([quarter, dated, make("2026-12-31")], new Date("2027-01-10T00:00:00Z"));
    expect(past.map(({ date }) => date)).toEqual(["2026-12-31"]);
    expect(upcoming).toEqual([dated, quarter]);
  });
});

describe("comingUpMilestones", () => {
  const rail = (publicationDate: string, trends = liveTrends) => comingUpMilestones(trends, publicationDate);

  it("puts confirmed dates first and keeps the late-December window on January events", () => {
    const items = rail("2026-12-27");
    expect(items.map(({ date, event, confirmed }) => ({ date, event, confirmed }))).toEqual([
      { date: "2027-01-04", event: "FedNow starts supporting the US leg of cross-border payments", confirmed: true },
      { date: "2027-01-09", event: "Banks outside the euro area must be able to receive instant euro payments", confirmed: true },
      { date: "2027-01-18", event: "GENIUS Act takes effect, with OCC and FDIC stablecoin final rules", confirmed: true },
    ]);
    expect(items.every(({ slug }) => slug.length > 0)).toBe(true);
    expect(comingUpMilestones(liveTrends, "2026-12-27", 42, 4).map(({ date }) => date)).toContain("2027-02-01");
  });

  it("drops dates outside the window and returns nothing for a bad edition date", () => {
    expect(rail("2026-12-27").some(({ date }) => date === "2027-03-01")).toBe(false);
    expect(rail("2027-03-15").map(({ date }) => date)).not.toContain("2027-01-04");
    expect(comingUpMilestones(liveTrends, "not-a-date")).toEqual([]);
    expect(comingUpMilestones([], "2026-12-27")).toEqual([]);
  });
});

describe("archive and search", () => {
  const issues = [
    { publication_date: "2026-12-20", content: { perspective: "Settlement finality is today’s theme.", news: [
      { title: "Visa Settles in Stablecoins", body: "Visa expanded settlement.", source: { name: "Reuters", url: "https://reuters.com/a" } },
      { title: "Klarna Opens a Lisbon Office", body: "The office opens in May. Visa is not involved.", source: "Finextra" },
    ] } },
    { publication_date: "2026-11-02", content: { news: [
      { title: "Pix Volumes Jump", body: "Pix grew again.", source: "PYMNTS" },
      { title: "Stablecoin Payouts Reach FedNow Banks", body: "Payouts settle at once.", source: "PYMNTS" },
    ] } },
  ].flatMap((row) => normalizeIssue(row) ?? []);
  const archive = buildTrendArchive(liveTrends, issues);
  const index = buildSearchIndex(archive);
  const titles = (query: string, options?: { limit?: number }) => searchArchive(index, query, options).map(({ title }) => title);

  it("groups stories by trend, newest first", () => {
    expect(archive.storiesByTrend.get(STABLECOINS)?.map(({ date }) => date)).toEqual(["2026-12-20", "2026-11-02"]);
    expect(archive.storiesByTrend.get(BNPL)).toEqual([]);
  });

  it("relates trends by shared stories, then weight, and never to themselves", () => {
    const related = relatedTrends(archive, STABLECOINS);
    expect(related[0]).toMatchObject({ trend: { slug: REAL_TIME }, shared: 1 });
    expect(related).toHaveLength(3);
    expect(related.map(({ trend }) => trend.slug)).not.toContain(STABLECOINS);
  });

  it("puts trends first, found by name, signal or alias", () => {
    expect(searchArchive(index, "usdc")[0]).toMatchObject({ kind: "trend", href: `/trends/${STABLECOINS}` });
    expect(titles("pix")).toEqual(["Real-Time Payments & Cross-Border Infrastructure", "Pix Volumes Jump"]);
  });

  it("ranks a headline match above a summary match", () => {
    expect(titles("visa")).toEqual(["Visa Settles in Stablecoins", "Klarna Opens a Lisbon Office"]);
  });

  it("requires every term, in any order, and matches prefixes", () => {
    expect(titles("stablecoins visa")).toEqual(["Visa Settles in Stablecoins"]);
    expect(titles("klarn lis")).toEqual(["Klarna Opens a Lisbon Office"]);
    expect(titles("klarna zzz")).toEqual([]);
    expect(titles("larna")).toEqual([]);
  });

  it("finds stories by source, date and tagged trend, and perspectives by text", () => {
    expect(titles("reuters")).toEqual(["Visa Settles in Stablecoins"]);
    expect(titles("2026-11-02")).toHaveLength(2);
    expect(searchArchive(index, "finality")).toEqual([
      { kind: "perspective", title: "Perspective, 20 Dec 2026", snippet: "Settlement finality is today’s theme.", href: "/issues/2026-12-20", date: "2026-12-20", source: null, trends: [] },
    ]);
  });

  it("returns nothing for short or symbol-only queries and honours the limit", () => {
    for (const query of ["", " ", "v", "(((", ".*", "\\"]) expect(searchArchive(index, query)).toEqual([]);
    expect(titles("sta", { limit: 1 })).toHaveLength(1);
  });

  it("cuts snippets around the first hit at word boundaries", () => {
    const body = `${"Opening words that go on for a while. ".repeat(6)}The regulator named Klarna in its filing and asked for more detail.`;
    const snippet = searchSnippet(body, ["klarna"]);
    expect(snippet).toContain("Klarna");
    expect(snippet.startsWith("…")).toBe(true);
    expect(snippet.length).toBeLessThanOrEqual(153);
    expect(searchSnippet("Short body.", ["zzz"])).toBe("Short body.");
  });

  it("centres a snippet on accented text, composed or not", () => {
    // Accents and a ligature before the hit would shift an offset taken from folded text.
    const body = `${"São Paulo’s café ofﬁce opened às dez. ".repeat(8)}Itaú now offers Pix Automático to every customer in the country, it said on Monday.`;
    for (const text of [body, body.normalize("NFD")]) {
      const snippet = searchSnippet(text, ["automatico"]);
      expect(snippet.normalize("NFC")).toContain("Pix Automático to every");
      expect(snippet.startsWith("…")).toBe(true);
      expect(text).toContain(snippet.slice(1).replace(/[….]$/, ""));
    }
  });
});

it("has curated rules only for well-formed slugs", () => {
  for (const slug of Object.keys(TREND_RULES)) expect(slugifyTrend(slug)).toBe(slug);
});
