/**
 * Deterministic trend and archive engine. Pure functions only: no network, no
 * file system, no model calls. `trendArchive.ts` does the loading.
 */
import matter from "gray-matter";
import { stripInternalNotes } from "./internalNotes";
import { isIssueDate, issuePath, trendPath } from "./seo";
import { foldWithOrigins, MIN_QUERY_LENGTH, normalizeQuery, queryTerms, tokenize } from "./searchText";
import { TREND_RULES, type TrendRule } from "./trendRules";

const DAY_MS = 86_400_000;

/* ------------------------------------------------------------------ types */

export type MilestonePrecision = "day" | "month" | "quarter";

export interface TrendMilestone {
  /** First day of the stated day, month or quarter. */
  date: string;
  /** Last day of that period. Equal to `date` for day precision. */
  endDate: string;
  precision: MilestonePrecision;
  event: string;
  region: string | null;
  sourceUrl: string | null;
  confirmed: boolean;
}

export interface TrendDefinition {
  slug: string;
  name: string;
  /** The name up to its first comma or ampersand: "Stablecoins". */
  shortName: string;
  weight: number;
  status: string;
  overview: string;
  watchFor: string[];
  companies: string[];
  signals: string[];
  milestones: TrendMilestone[];
}

export interface ArchiveStory {
  id: string;
  date: string;
  title: string;
  summary: string;
  sourceName: string | null;
  sourceUrl: string | null;
}

export interface ArchiveIssue {
  date: string;
  perspective: string | null;
  stories: ArchiveStory[];
}

/** Where the evidence for a tag was found, strongest first. */
export type TagStrength = "headline" | "lede" | "body";

export interface TrendTag {
  slug: string;
  strength: TagStrength;
}

export interface TaggedStory extends ArchiveStory {
  tags: TrendTag[];
}

/* ------------------------------------------------------------------- YAML */

/** Parse a YAML document with the js-yaml build that ships inside gray-matter. */
export function parseYaml(raw: string): unknown {
  try {
    const document = raw.replace(/^\uFEFF/, "").replace(/^---[ \t]*\r?\n/, "");
    // Passing options also bypasses gray-matter's cache of failed parses.
    return matter(`@@yaml\n${document}\n@@end\n`, { delimiters: ["@@yaml", "@@end"] }).data;
  } catch (error) {
    console.error("Trend YAML could not be parsed:", error instanceof Error ? error.message : error);
    return null;
  }
}

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function text(value: unknown): string {
  if (typeof value === "string") return value.replace(/\s+/g, " ").trim();
  return typeof value === "number" ? String(value) : "";
}

function textList(value: unknown): string[] {
  return Array.isArray(value) ? value.map(text).filter(Boolean) : [];
}

/** A YAML date in either form: a string, or the Date js-yaml makes of an unquoted one. */
function isoDay(value: unknown): string | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString().slice(0, 10);
  const day = text(value);
  return isIssueDate(day) ? day : null;
}

export function httpUrl(value: unknown): string | null {
  const candidate = text(value);
  if (!candidate) return null;
  try {
    const url = new URL(candidate);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

export function slugifyTrend(name: string): string {
  return tokenize(name).replace(/ /g, "-");
}

/** "Stablecoins, Tokenized Money & Settlement" -> "Stablecoins" */
export function shortTrendName(name: string): string {
  return name.split(/\s*,\s*|\s+&\s+/)[0].trim() || name;
}

/** The short name as it reads mid-sentence: "digital euro", "BNPL". */
export function inlineTrendName(shortName: string): string {
  return shortName.replace(/\b[A-Z][a-z]+\b/g, (word) => word.toLowerCase());
}

/** "get daily updates on stablecoins and payments", without saying "payment" twice. */
export function subscribeHeading(name: string): string {
  return `get daily updates on ${name}${/\bpayments?\b/i.test(name) ? "" : " and payments"}`;
}

// `description` and `watch_for` in config.yml are written for the agents as well
// as for people. A trend with `public_summary` / `public_watch_for` publishes
// those instead. For the rest, sentences that brief the agents are dropped:
// better a shorter overview than an instruction on a public page.
const BRIEFING_PHRASE =
  /\b(?:editions?|review window|this window|look for coverage|follow-up stories|boilerplate|caveats?|not evidence|corridor-level evidence|treat (?:it|them) as|counts? only|counted on|(?:must|should|needs? to) be (?:separated|distinguished|judged|covered|framed|discounted))\b/i;

// Verbs that open an instruction. Words that are as often nouns ("check fraud",
// "track record", "use cases") need the words that make them a command.
const INSTRUCTION = [
  "judge", "assess", "weigh", "measure", "compare", "monitor", "prioriti[sz]e", "emphasi[sz]e", "highlight",
  "ignore", "avoid", "skip", "exclude", "include", "prefer", "favou?r", "treat", "consider", "distinguish",
  "remember", "verify", "explain", "mention", "cite", "flag", "require", "watch", "cover",
  "track(?! records?\\b)", "follow(?![- ]?(?:up|on)\\b)", "focus (?:on|only)", "look (?:for|at|beyond|past)", "lead with",
  "separate\\b.*\\bfrom", "check (?:whether|that|for|if|how)", "count (?:only|on|it|them)", "note (?:that|how|whether)",
  "ask (?:whether|how|who|what)", "report (?:only|on|whether)", "use (?:this|these|it|them|only)",
  "keep (?:it|them|this|these|to)", "be (?:wary|careful|sceptical|skeptical)", "do not", "don['\u2019]t", "never(?! before\\b)",
].join("|");
const INSTRUCTION_SENTENCE = new RegExp(
  "(?:^|[;:]\\s+|,\\s+(?:so|then)\\s+|^(?:for|when|if|in|before|after|unless|where|until)\\b[^,]*,\\s+)" +
    `(?:(?:please|also|always|then|instead|only|and|but)\\s+)*(?:${INSTRUCTION})\\b`,
  "i",
);

function briefsAgents(sentence: string): boolean {
  return BRIEFING_PHRASE.test(sentence) || INSTRUCTION_SENTENCE.test(sentence.trim());
}

function sentences(value: string): string[] {
  return value
    .replace(/\b(?:\p{L}\.){2,}/gu, (match) => match.replace(/\./g, ""))
    .replace(/\b(Inc|Ltd|Corp|Co|No|vs|St|Mr|Ms|Dr)\./g, "$1")
    .split(/(?<=[.!?])\s+/)
    .filter(Boolean);
}

export function publicTrendCopy(value: string): string {
  return sentences(value).filter((sentence) => !briefsAgents(sentence)).join(" ");
}

function watchList(value: string): string[] {
  return sentences(value)
    .flatMap((sentence) => sentence.split(/\s*;\s*/))
    .map((item) => item.replace(/^and\s+/i, "").replace(/\.$/, "").trim())
    .filter(Boolean);
}

function periodEnd(date: string, precision: MilestonePrecision): string {
  if (precision === "day") return date;
  const [year, month] = date.split("-").map(Number);
  const lastMonth = precision === "month" ? month : Math.ceil(month / 3) * 3;
  return new Date(Date.UTC(year, lastMonth, 0)).toISOString().slice(0, 10);
}

/** Calendar rows grouped by trend name. Invalid rows are skipped. */
export function parseMilestones(raw: string): Map<string, TrendMilestone[]> {
  const byTrend = new Map<string, TrendMilestone[]>();
  // js-yaml rolls an impossible bare date over (2027-02-30 becomes 2 March), so
  // read dates as text and let isoDay reject them.
  const quoted = raw.replace(/^(\s*(?:-\s+)?date:\s*)(\d{4}-\d{2}-\d{2})(?=\s*(?:#.*)?$)/gm, '$1"$2"');
  const rows = record(parseYaml(quoted))?.calendar;
  if (!Array.isArray(rows)) return byTrend;

  for (const row of rows) {
    const entry = record(row);
    const date = isoDay(entry?.date);
    const event = text(entry?.event);
    const trend = text(entry?.trend);
    const precision = text(entry?.date_precision) || "day";
    if (!entry || !date || !event || !trend) continue;
    if (precision !== "day" && precision !== "month" && precision !== "quarter") continue;
    const list = byTrend.get(trend) ?? [];
    list.push({
      date,
      endDate: periodEnd(date, precision),
      precision,
      event,
      region: text(entry.region) || null,
      sourceUrl: httpUrl(entry.source_url),
      confirmed: entry.confirmed === true,
    });
    byTrend.set(trend, list);
  }
  for (const list of byTrend.values()) list.sort((a, b) => a.date.localeCompare(b.date) || Number(b.confirmed) - Number(a.confirmed));
  return byTrend;
}

/** Typed trends, heaviest first. Unusable input gives an empty list, never a throw. */
export function parseTrends(configRaw: string, calendarRaw = ""): TrendDefinition[] {
  const rows = record(parseYaml(configRaw))?.current_trends;
  if (!Array.isArray(rows)) return [];
  const milestones = parseMilestones(calendarRaw);
  const trends = new Map<string, TrendDefinition>();

  for (const row of rows) {
    const entry = record(row);
    const name = text(entry?.name);
    const slug = slugifyTrend(name);
    if (!entry || !slug || trends.has(slug)) continue;
    const publicWatchFor = watchList(text(entry.public_watch_for));
    trends.set(slug, {
      slug,
      name,
      shortName: shortTrendName(name),
      weight: typeof entry.weight === "number" && Number.isFinite(entry.weight) ? entry.weight : 0,
      status: text(entry.status) || "active",
      overview: text(entry.public_summary) || publicTrendCopy(text(entry.description)),
      watchFor: publicWatchFor.length ? publicWatchFor : watchList(text(entry.watch_for)).filter((item) => !briefsAgents(item)),
      companies: textList(entry.companies_to_watch),
      signals: textList(entry.signals),
      milestones: milestones.get(name) ?? [],
    });
  }
  return [...trends.values()].sort((a, b) => b.weight - a.weight || a.name.localeCompare(b.name));
}

/* ---------------------------------------------------------- normalisation */

/** Sources have been stored as {name,url}, "Name", "https://…" and "Name - https://…". */
export function normalizeSource(source: unknown, fallbackUrl?: unknown): { name: string | null; url: string | null } {
  const entry = record(source);
  const label = entry ? text(entry.name) : text(source);
  const inline = label.match(/https?:\/\/\S+/)?.[0];
  const url = httpUrl(entry?.url) ?? httpUrl(inline) ?? httpUrl(fallbackUrl);
  const name = label.replace(/https?:\/\/\S+/, "").replace(/[\s\-–—:|(]+$/, "").trim();
  return { name: name || (url ? new URL(url).hostname.replace(/^www\./, "") : null), url };
}

/** A story's headline and summary under any of the names they have been stored as. */
function storyText(story: Record<string, unknown> | null): Pick<ArchiveStory, "title" | "summary"> {
  return {
    title: stripInternalNotes(text(story?.title) || text(story?.headline)).trim(),
    summary: stripInternalNotes(text(story?.body) || text(story?.summary) || text(story?.description)).trim(),
  };
}

/** One `newsletters` row in any historical shape. Null when it holds nothing usable. */
export function normalizeIssue(row: unknown): ArchiveIssue | null {
  const entry = record(row);
  const date = text(entry?.publication_date).slice(0, 10);
  if (!entry || !isIssueDate(date)) return null;

  let content: unknown = entry.content;
  if (typeof content === "string") {
    try {
      content = JSON.parse(content);
    } catch {
      return null;
    }
  }
  const body = record(content);
  const items = Array.isArray(content) ? content : (body?.news ?? body?.stories);
  const stories: ArchiveStory[] = [];
  const seen = new Set<string>();

  for (const item of Array.isArray(items) ? items : []) {
    const story = record(item);
    const { title, summary } = storyText(story);
    const key = tokenize(title);
    if (!story || !key || seen.has(key)) continue;
    seen.add(key);
    const source = normalizeSource(story.source, story.url ?? story.link);
    stories.push({
      id: `${date}-${stories.length + 1}`,
      date,
      title,
      summary,
      sourceName: source.name,
      sourceUrl: source.url,
    });
  }

  const perspective = stripInternalNotes(text(body?.perspective)).trim() || null;
  return stories.length || perspective ? { date, perspective, stories } : null;
}

/** Newest first. A headline that ran again in a later issue is kept once, at its first date. */
export function mergeIssues(issues: ArchiveIssue[]): ArchiveIssue[] {
  const seen = new Set<string>();
  return [...issues]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((issue) => ({
      ...issue,
      stories: issue.stories.filter((story) => {
        const key = tokenize(story.title);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      }),
    }))
    .reverse();
}

/* ---------------------------------------------------------------- tagging */

interface CompiledTrend {
  slug: string;
  pattern: RegExp;
  exclude: RegExp | null;
  /** Term form -> words, one of which must appear in the headline or lede. */
  context: Map<string, RegExp>;
}

/** Spellings of a term. Only a lower-case last word or an acronym is inflected. */
function termForms(term: string): string[] {
  const base = tokenize(term);
  if (!base) return [];
  const last = term.trim().split(/[\s-]+/).pop() ?? "";
  if (/^[A-Z]{3,}$/.test(last)) return [base, `${base}s`];
  if (!/^[a-z]{3,}$/.test(last)) return [base];
  const forms = [base];
  if (/[^s]s$/.test(base)) forms.push(base.slice(0, -1));
  else if (/(?:s|x|ch|sh)$/.test(base)) forms.push(`${base}es`);
  else if (/[^aeiou]y$/.test(base)) forms.push(`${base.slice(0, -1)}ies`);
  else forms.push(`${base}s`);
  return forms;
}

/** Whole-word alternation over space-separated tokens, longest phrase first. */
function wordPattern(forms: string[]): RegExp | null {
  const unique = [...new Set(forms)].sort((a, b) => b.length - a.length);
  return unique.length ? new RegExp(`(?<= )(?:${unique.join("|")})(?= )`, "gu") : null;
}

export function compileTrends(
  trends: Pick<TrendDefinition, "slug" | "signals">[],
  rules: Record<string, TrendRule> = TREND_RULES,
): CompiledTrend[] {
  return trends.flatMap(({ slug, signals }) => {
    const rule = rules[slug] ?? {};
    const pattern = wordPattern([...signals, ...(rule.aliases ?? [])].flatMap(termForms));
    if (!pattern) return [];
    const context = new Map<string, RegExp>();
    for (const { terms, anyOf } of rule.requireContext ?? []) {
      const needed = wordPattern(anyOf.flatMap(termForms));
      if (needed) for (const form of terms.flatMap(termForms)) context.set(form, needed);
    }
    return [{ slug, pattern, exclude: wordPattern((rule.exclude ?? []).flatMap(termForms)), context }];
  });
}

const STRENGTH_ORDER: TagStrength[] = ["headline", "lede", "body"];

/**
 * Precision-first tagging. A trend applies when one of its terms is in the
 * headline, in the first sentence of the summary (what happened), or appears at
 * least twice in the rest. One mention in the closing commentary is not enough.
 */
export function tagStory(story: Pick<ArchiveStory, "title" | "summary">, compiled: CompiledTrend[]): TrendTag[] {
  const [first = "", ...others] = sentences(story.summary);
  // "|" keeps a phrase from matching across a sentence break.
  const headline = ` ${tokenize(story.title)} `;
  const lede = ` ${tokenize(first)} `;
  const rest = ` ${others.map(tokenize).join(" | ")} `;
  const subject = `${headline}|${lede}`;

  const tags = compiled.flatMap(({ slug, pattern, exclude, context }): TrendTag[] => {
    const count = (value: string) =>
      ((exclude ? value.replace(exclude, "|") : value).match(pattern) ?? []).filter((form) => {
        const needed = context.get(form);
        return !needed || subject.search(needed) !== -1;
      }).length;
    if (count(headline)) return [{ slug, strength: "headline" }];
    if (count(lede)) return [{ slug, strength: "lede" }];
    return count(rest) >= 2 ? [{ slug, strength: "body" }] : [];
  });
  return tags.sort((a, b) => STRENGTH_ORDER.indexOf(a.strength) - STRENGTH_ORDER.indexOf(b.strength));
}

/** A trend as a story card links to it. */
export interface StoryTrend {
  slug: string;
  name: string;
  /** "digital euro", "BNPL" */
  label: string;
}

export const MAX_STORY_TRENDS = 3;

/** The trends to link from each story of an issue, strongest evidence first, in story order. */
export function storyTrends(stories: unknown[], trends: TrendDefinition[], limit = MAX_STORY_TRENDS): StoryTrend[][] {
  const compiled = compileTrends(trends);
  const links = new Map(
    trends.map(({ slug, name, shortName }): [string, StoryTrend] => [slug, { slug, name, label: inlineTrendName(shortName) }]),
  );
  return stories.map((story) =>
    tagStory(storyText(record(story)), compiled)
      .slice(0, limit)
      .flatMap(({ slug }) => links.get(slug) ?? []),
  );
}

/* ------------------------------------------------------------- statistics */

export const SPARKLINE_WEEKS = 26;

export type TrendMomentum = "rising" | "steady" | "cooling" | "quiet";

export interface TrendStats {
  total: number;
  last30: number;
  prior30: number;
  momentum: TrendMomentum;
  /** Stories per trailing seven-day window, oldest first; the last one ends today. */
  weekly: number[];
  latestDate: string | null;
}

export function utcDay(now: Date): string {
  return now.toISOString().slice(0, 10);
}

/** Whole days from `from` to `to`, both YYYY-MM-DD. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

function momentum(last30: number, prior30: number): TrendMomentum {
  if (last30 === 0 && prior30 === 0) return "quiet";
  // Small counts move by one or two stories for no reason; ask for a real gap.
  const change = last30 - prior30;
  if (Math.abs(change) < Math.max(2, prior30 * 0.2)) return "steady";
  return change > 0 ? "rising" : "cooling";
}

export function trendStats(stories: Pick<ArchiveStory, "date">[], now: Date, weeks = SPARKLINE_WEEKS): TrendStats {
  const today = utcDay(now);
  const weekly = new Array<number>(weeks).fill(0);
  let last30 = 0;
  let prior30 = 0;
  let latestDate: string | null = null;

  for (const { date } of stories) {
    if (!latestDate || date > latestDate) latestDate = date;
    const age = daysBetween(date, today);
    if (age < 0) continue;
    if (age < 30) last30 += 1;
    else if (age < 60) prior30 += 1;
    const bucket = weeks - 1 - Math.floor(age / 7);
    if (bucket >= 0) weekly[bucket] += 1;
  }
  return { total: stories.length, last30, prior30, momentum: momentum(last30, prior30), weekly, latestDate };
}

/* ------------------------------------------------------------- milestones */

export function milestoneDateLabel({ date, precision }: Pick<TrendMilestone, "date" | "precision">): string {
  if (precision === "quarter") return `Q${Math.ceil(Number(date.slice(5, 7)) / 3)} ${date.slice(0, 4)}`;
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: precision === "day" ? "numeric" : undefined,
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Same wording as the Friday radar: unconfirmed days are planned, wider periods expected. */
export function milestoneStatus({ confirmed, precision }: Pick<TrendMilestone, "confirmed" | "precision">): string {
  if (confirmed) return "confirmed";
  return precision === "day" ? "planned" : "expected";
}

export function milestoneCountdown(milestone: TrendMilestone, now: Date): string {
  const today = utcDay(now);
  if (milestone.endDate < today) return "passed";
  const days = daysBetween(today, milestone.date);
  if (milestone.precision !== "day") {
    // Only the period is known, so a day count would claim too much.
    if (days <= 0) return `this ${milestone.precision}`;
    if (days < 14) return "within 2 weeks";
    return days < 60 ? `in ~${Math.round(days / 7)} weeks` : `in ~${Math.round(days / 30.44)} months`;
  }
  if (days === 0) return "today";
  return days === 1 ? "tomorrow" : `in ${days} days`;
}

export function splitMilestones(milestones: TrendMilestone[], now: Date): { past: TrendMilestone[]; upcoming: TrendMilestone[] } {
  const today = utcDay(now);
  // A month or quarter already under way is due by its end, so dated events inside it come first.
  const due = (item: TrendMilestone) => (item.date >= today ? item.date : item.endDate);
  return {
    past: milestones.filter((item) => item.endDate < today).sort((a, b) => a.date.localeCompare(b.date)),
    upcoming: milestones
      .filter((item) => item.endDate >= today)
      .sort((a, b) => due(a).localeCompare(due(b)) || Number(b.confirmed) - Number(a.confirmed)),
  };
}

/** Inclusive look-ahead for the daily email "coming up" rail. */
export const EMAIL_COMING_UP_DAYS = 42;
/** Compact rail: three dated rows. */
export const EMAIL_COMING_UP_LIMIT = 3;

export interface ComingUpMilestone extends TrendMilestone {
  slug: string;
  trendName: string;
}

function addUtcDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/**
 * Upcoming milestones for a daily edition. Confirmed dates come first, then
 * earlier dates. A month or quarter counts when its period overlaps the window.
 * Empty when the publication date is unusable or nothing falls in range.
 */
export function comingUpMilestones(
  trends: TrendDefinition[],
  publicationDate: string,
  days = EMAIL_COMING_UP_DAYS,
  limit = EMAIL_COMING_UP_LIMIT,
): ComingUpMilestone[] {
  if (!isIssueDate(publicationDate) || days < 0 || limit <= 0) return [];
  const windowEnd = addUtcDays(publicationDate, days);
  return trends
    .flatMap((trend) =>
      trend.milestones
        .filter((milestone) => milestone.endDate >= publicationDate && milestone.date <= windowEnd)
        .map((milestone) => ({ ...milestone, slug: trend.slug, trendName: trend.shortName })),
    )
    .sort(
      (a, b) =>
        Number(b.confirmed) - Number(a.confirmed) ||
        a.date.localeCompare(b.date) ||
        a.event.localeCompare(b.event),
    )
    .slice(0, limit);
}

/* ---------------------------------------------------------------- archive */

export interface TrendArchive {
  trends: TrendDefinition[];
  issues: ArchiveIssue[];
  stories: TaggedStory[];
  storiesByTrend: Map<string, TaggedStory[]>;
}

/** Everything the pages and the search endpoint read, newest story first. */
export function buildTrendArchive(trends: TrendDefinition[], issues: ArchiveIssue[]): TrendArchive {
  const merged = mergeIssues(issues);
  const compiled = compileTrends(trends);
  const stories = merged.flatMap((issue) => issue.stories.map((story) => ({ ...story, tags: tagStory(story, compiled) })));
  const storiesByTrend = new Map<string, TaggedStory[]>(trends.map(({ slug }) => [slug, []]));
  for (const story of stories) for (const { slug } of story.tags) storiesByTrend.get(slug)?.push(story);
  return { trends, issues: merged, stories, storiesByTrend };
}

/** Trends most often tagged on the same stories, normalised so big trends do not always win. */
export function relatedTrends(archive: TrendArchive, slug: string, limit = 3): Array<{ trend: TrendDefinition; shared: number }> {
  const own = archive.storiesByTrend.get(slug) ?? [];
  return archive.trends
    .filter((trend) => trend.slug !== slug)
    .map((trend) => {
      const shared = own.filter((story) => story.tags.some((tag) => tag.slug === trend.slug)).length;
      const size = archive.storiesByTrend.get(trend.slug)?.length ?? 0;
      return { trend, shared, score: shared ? shared / Math.sqrt(own.length * size) : 0 };
    })
    .sort((a, b) => b.score - a.score || b.trend.weight - a.trend.weight || a.trend.name.localeCompare(b.trend.name))
    .slice(0, limit)
    .map(({ trend, shared }) => ({ trend, shared }));
}

/* ----------------------------------------------------------------- search */

export type SearchKind = "trend" | "story" | "perspective";

export interface SearchResult {
  kind: SearchKind;
  title: string;
  snippet: string;
  href: string;
  date: string | null;
  source: string | null;
  trends: string[];
}

interface SearchEntry {
  result: Omit<SearchResult, "snippet">;
  body: string;
  /** Space-padded tokens, by how much a hit is worth. */
  title: string;
  meta: string;
  text: string;
}

export type SearchIndex = SearchEntry[];

function perspectiveTitle(date: string): string {
  const day = new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return `Perspective, ${day}`;
}

export function buildSearchIndex(archive: TrendArchive, rules: Record<string, TrendRule> = TREND_RULES): SearchIndex {
  const names = new Map(archive.trends.map((trend) => [trend.slug, trend]));
  const pad = (value: string) => ` ${tokenize(value)} `;
  const entry = (result: SearchEntry["result"], body: string, meta: string): SearchEntry => ({
    result, body, title: pad(result.title), meta: pad(meta), text: pad(body),
  });

  return [
    ...archive.trends.map((trend) =>
      entry(
        { kind: "trend", title: trend.name, href: trendPath(trend.slug), date: null, source: null, trends: [] },
        trend.overview,
        [...trend.signals, ...(rules[trend.slug]?.aliases ?? [])].join(" "),
      ),
    ),
    ...archive.stories.map((story) => {
      const trends = story.tags.flatMap(({ slug }) => names.get(slug) ?? []);
      return entry(
        {
          kind: "story", title: story.title, href: issuePath(story.date), date: story.date,
          source: story.sourceName, trends: trends.map(({ shortName }) => shortName),
        },
        story.summary,
        [story.sourceName ?? "", story.date, ...trends.map(({ name }) => name)].join(" "),
      );
    }),
    ...archive.issues.flatMap((issue) =>
      issue.perspective
        ? [entry(
            { kind: "perspective", title: perspectiveTitle(issue.date), href: issuePath(issue.date), date: issue.date, source: null, trends: [] },
            issue.perspective,
            issue.date,
          )]
        : [],
    ),
  ];
}

const SNIPPET_LENGTH = 150;

/** A window of `body` around the first hit, cut at spaces. */
export function searchSnippet(body: string, terms: string[]): string {
  if (body.length <= SNIPPET_LENGTH) return body;
  // Terms are folded, so look for them in folded text and map the hit back.
  const { folded, origin } = foldWithOrigins(body);
  const hits = terms.map((term) => folded.search(new RegExp(`(?<![\\p{L}\\p{N}])${term}`, "u"))).filter((at) => at >= 0);
  const hit = hits.length ? origin[Math.min(...hits)] : 0;
  let start = hit < SNIPPET_LENGTH * 0.6 ? 0 : body.lastIndexOf(" ", hit - 50) + 1;
  if (start < 0) start = 0;
  const cut = body.lastIndexOf(" ", start + SNIPPET_LENGTH);
  const end = start + SNIPPET_LENGTH >= body.length ? body.length : cut > start ? cut : start + SNIPPET_LENGTH;
  return `${start > 0 ? "…" : ""}${body.slice(start, end).replace(/[\s,;:.]+$/, "")}${end < body.length ? "…" : body.slice(-1) === "." ? "." : ""}`;
}

/** 0 when the term is absent; a whole word beats a prefix, the title beats the rest. */
function termScore(entry: SearchEntry, term: string): number {
  if (entry.title.includes(` ${term} `)) return 12;
  if (entry.title.includes(` ${term}`)) return 8;
  if (entry.meta.includes(` ${term} `)) return 5;
  if (entry.meta.includes(` ${term}`)) return 3;
  if (entry.text.includes(` ${term} `)) return 2;
  return entry.text.includes(` ${term}`) ? 1 : 0;
}

/** Every term must match somewhere. Trends come first, then stories by score and date. */
export function searchArchive(
  index: SearchIndex,
  query: string,
  { limit = 20, trendLimit = 4 }: { limit?: number; trendLimit?: number } = {},
): SearchResult[] {
  const phrase = normalizeQuery(query);
  const terms = queryTerms(query);
  if (phrase.length < MIN_QUERY_LENGTH) return [];

  const scored: Array<{ entry: SearchEntry; score: number }> = [];
  for (const entry of index) {
    let score = 0;
    for (const term of terms) {
      const value = termScore(entry, term);
      if (value === 0) {
        score = 0;
        break;
      }
      score += value;
    }
    if (score === 0) continue;
    if (entry.title.includes(` ${phrase} `)) score += 10;
    else if (terms.length > 1 && entry.text.includes(` ${phrase} `)) score += 4;
    if (entry.result.kind === "perspective") score -= 0.5;
    scored.push({ entry, score });
  }
  scored.sort((a, b) => b.score - a.score || (b.entry.result.date ?? "").localeCompare(a.entry.result.date ?? ""));

  const trends = scored.filter(({ entry }) => entry.result.kind === "trend").slice(0, trendLimit);
  const rest = scored.filter(({ entry }) => entry.result.kind !== "trend");
  return [...trends, ...rest].slice(0, limit).map(({ entry }) => ({ ...entry.result, snippet: searchSnippet(entry.body, terms) }));
}
