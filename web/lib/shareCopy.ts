/**
 * Share cards: what can be shared, the URLs and file names that name it, the X
 * post that goes with it, and the line breaking the images use. Pure and safe
 * in the browser. `shareData.ts` loads the records, `shareCards.tsx` draws them.
 */
import { isIssueDate, issueUrl, trendUrl, truncateAtWord } from "./seo";

export const SHARE_KINDS = ["story", "issue", "trend", "curiosity"] as const;
export type ShareKind = (typeof SHARE_KINDS)[number];

export const SHARE_FORMATS = {
  square: { width: 1080, height: 1080 },
  landscape: { width: 1200, height: 630 },
  portrait: { width: 1080, height: 1350 },
} as const;
export type ShareFormat = keyof typeof SHARE_FORMATS;

export const SHARE_THEMES = ["dark", "light"] as const;
export type ShareTheme = (typeof SHARE_THEMES)[number];

/** The published record a card shows. */
export type ShareTarget =
  | { kind: "story"; date: string; story: number }
  | { kind: "issue"; date: string }
  | { kind: "curiosity"; date: string }
  | { kind: "trend"; slug: string };

export interface ShareLook {
  format: ShareFormat;
  theme: ShareTheme;
}

export const DEFAULT_LOOK: ShareLook = { format: "square", theme: "dark" };

/** A target with everything its card and its post say. */
export type ShareCard =
  | {
      kind: "story";
      date: string;
      story: number;
      total: number;
      title: string;
      body: string;
      sourceName: string | null;
      /** Pill labels of the matched trends. */
      trends: string[];
    }
  | { kind: "issue"; date: string; titles: string[] }
  | {
      kind: "curiosity";
      date: string;
      year: string | null;
      country: { code: string; name: string } | null;
      hook: string;
      sourceName: string | null;
    }
  | {
      kind: "trend";
      slug: string;
      name: string;
      total: number;
      latestDate: string | null;
      /** Stories per week, oldest first. */
      weekly: number[];
      next: { date: string; status: string; event: string } | null;
    };

/* ------------------------------------------------------------- parameters */

export function isShareKind(value: unknown): value is ShareKind {
  return SHARE_KINDS.includes(value as ShareKind);
}

export function isShareFormat(value: unknown): value is ShareFormat {
  return typeof value === "string" && Object.hasOwn(SHARE_FORMATS, value);
}

export function isShareTheme(value: unknown): value is ShareTheme {
  return SHARE_THEMES.includes(value as ShareTheme);
}

/** "1" to "99". No signs, spaces or leading zeros, so one card has one URL. */
export function parseStoryNumber(value: string | null | undefined): number | null {
  return value && /^[1-9]\d?$/.test(value) ? Number(value) : null;
}

const TARGET_PARAMS: Record<ShareKind, string[]> = {
  story: ["date", "story"],
  issue: ["date"],
  curiosity: ["date"],
  trend: ["slug"],
};

export type ShareRequest = { ok: true; target: ShareTarget; look: ShareLook } | { ok: false; message: string };

/** Strict: a parameter the kind does not take is an error, not something to ignore. */
export function parseShareRequest(params: URLSearchParams): ShareRequest {
  const fail = (message: string): ShareRequest => ({ ok: false, message });
  const kind = params.get("kind");
  if (!isShareKind(kind)) return fail(`kind must be one of: ${SHARE_KINDS.join(", ")}.`);

  const allowed = ["kind", "format", "theme", ...TARGET_PARAMS[kind]];
  const names = [...params.keys()];
  if (names.some((name) => !allowed.includes(name))) return fail(`A ${kind} card only takes: ${allowed.join(", ")}.`);
  if (new Set(names).size !== names.length) return fail("Each parameter can be given once.");

  const format = params.get("format") ?? DEFAULT_LOOK.format;
  if (!isShareFormat(format)) return fail(`format must be one of: ${Object.keys(SHARE_FORMATS).join(", ")}.`);
  const theme = params.get("theme") ?? DEFAULT_LOOK.theme;
  if (!isShareTheme(theme)) return fail(`theme must be one of: ${SHARE_THEMES.join(", ")}.`);
  const look = { format, theme };

  if (kind === "trend") {
    const slug = params.get("slug") ?? "";
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 120) return fail("slug must be a trend slug.");
    return { ok: true, target: { kind, slug }, look };
  }
  const date = params.get("date") ?? "";
  if (!isIssueDate(date)) return fail("date must be a real date, as YYYY-MM-DD.");
  if (kind !== "story") return { ok: true, target: { kind, date }, look };
  const story = parseStoryNumber(params.get("story"));
  if (!story) return fail("story must be a story number, from 1.");
  return { ok: true, target: { kind, date, story }, look };
}

function shareQuery(target: ShareTarget, look?: ShareLook): string {
  const params = new URLSearchParams({ kind: target.kind });
  if (target.kind === "trend") params.set("slug", target.slug);
  else params.set("date", target.date);
  if (target.kind === "story") params.set("story", String(target.story));
  if (look) {
    params.set("format", look.format);
    params.set("theme", look.theme);
  }
  return params.toString();
}

/** The studio, opened on this card. */
export function shareStudioPath(target: ShareTarget, look?: ShareLook): string {
  return `/share?${shareQuery(target, look)}`;
}

export function shareCardPath(target: ShareTarget, look: ShareLook): string {
  return `/api/share-card?${shareQuery(target, look)}`;
}

export function padStory(story: number): string {
  return String(story).padStart(2, "0");
}

/** "tpn-2026-12-22-story-01-square.png". Dark is the default and is not named. */
export function shareFileName(target: ShareTarget, look: ShareLook): string {
  const subject =
    target.kind === "trend"
      ? `trend-${target.slug}`
      : target.kind === "story"
        ? `${target.date}-story-${padStory(target.story)}`
        : `${target.date}-${target.kind}`;
  return `tpn-${subject}-${look.format}${look.theme === "light" ? "-light" : ""}.png`;
}

/* ------------------------------------------------------------------ dates */

function formatDay(date: string, options: Intl.DateTimeFormatOptions): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { ...options, timeZone: "UTC" }).replace(/,/g, "");
}

/** "tue 22 dec 2026" */
export function cardDate(date: string): string {
  return formatDay(date, { weekday: "short", day: "numeric", month: "short", year: "numeric" }).toLowerCase();
}

/** "22 December 2026" */
export function longDate(date: string): string {
  return formatDay(date, { day: "numeric", month: "long", year: "numeric" });
}

/* ----------------------------------------------------------------- X post */

export const X_POST_LIMIT = 280;

/** The canonical page for a card, tagged so a subscription can be traced back to it. */
export function shareDestination(target: ShareTarget): string {
  const page = target.kind === "trend" ? trendUrl(target.slug) : issueUrl(target.date);
  return `${page}?utm_source=x&utm_medium=social&utm_campaign=share_${target.kind}`;
}

const ABBREVIATION_END = /(?:^|[\s(])(?:Inc|Ltd|Corp|Co|No|vs|St|Mr|Mrs|Ms|Dr|(?:\p{L}\.)*\p{L})\.$/u;

/** Sentences, without breaking after "Inc.", "vs." or "U.S.". */
export function splitSentences(text: string): string[] {
  const sentences: string[] = [];
  for (const part of text.replace(/\s+/g, " ").trim().split(/(?<=[.!?]["”’)]?) (?=["“‘(]?[\p{Lu}\d£$€])/u)) {
    const last = sentences.length - 1;
    if (last >= 0 && ABBREVIATION_END.test(sentences[last])) sentences[last] += ` ${part}`;
    else if (part) sentences.push(part);
  }
  return sentences;
}

/** Published copy as it goes into a post: no emoji, and nothing X would turn into a hashtag. */
function plain(text: string): string {
  return text
    .replace(/\p{Emoji_Presentation}|\u{FE0F}|\u{200D}/gu, "")
    .replace(/#(?=[\p{L}\p{N}_])/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** End cut text on a word that can end it: "…an application or…" reads as a mistake. */
function trimCut(text: string): string {
  return text.replace(/(?:\s+(?:a|an|the|and|or|of|to|in|on|at|by|for|with|that))+$/i, "").replace(/[\s,;:.–—-]+$/, "");
}

/** Shorten at the end of a clause where there is one, otherwise at a word. */
function shorten(text: string, max: number): string {
  if (text.length <= max) return text;
  const clause = [...text.slice(0, max).matchAll(/[,;:]?\s?[—–]|[,;:](?=\s)/g)].pop();
  return clause && clause.index > max * 0.45 ? `${text.slice(0, clause.index)}…` : `${trimCut(truncateAtWord(text, max).slice(0, -1))}…`;
}

const BREAK = "\n\n";

/**
 * The lead, cut to fit, then as many of the extras as there is room for, then
 * the link. When space is short the last extra is the one that stays.
 */
function compose(lead: string, extras: Array<string | null>, url: string, intro = ""): string {
  let room = X_POST_LIMIT - url.length - BREAK.length - (intro ? intro.length + BREAK.length : 0);
  const head = shorten(plain(lead), room);
  room -= head.length;
  const kept: string[] = [];
  for (const extra of [...extras].reverse()) {
    const text = plain(extra ?? "");
    if (!text || text.length + BREAK.length > room) continue;
    kept.unshift(text);
    room -= text.length + BREAK.length;
  }
  return [intro, head, ...kept, url].filter(Boolean).join(BREAK);
}

const NUMBER_WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];

/** The post that goes with a card, at most 280 characters with its link. Same card, same words. */
export function buildXPostDraft(card: ShareCard): string {
  const url = shareDestination(card);
  switch (card.kind) {
    case "story":
      return compose(
        card.title,
        [
          splitSentences(card.body)[0] ?? null,
          `Story ${card.story} of ${card.total}, ${longDate(card.date)}.${card.sourceName ? ` Source: ${card.sourceName}.` : ""}`,
        ],
        url,
      );
    case "issue": {
      const more = card.titles.length - 1;
      return compose(
        card.titles[0],
        [more > 0 ? `${NUMBER_WORDS[more] ?? more} more ${more === 1 ? "story" : "stories"} inside, sources linked.` : null],
        url,
        `Payments briefing, ${longDate(card.date)}.`,
      );
    }
    case "curiosity":
      return compose(
        card.year && !card.hook.includes(card.year) ? `${card.year}. ${card.hook}` : card.hook,
        [card.sourceName ? `Source: ${card.sourceName}` : null],
        url,
      );
    case "trend": {
      const coverage = `${card.total} ${card.total === 1 ? "story" : "stories"} tracked`;
      return compose(
        card.name,
        [
          card.next ? `Next: ${card.next.event}, ${card.next.date} (${card.next.status}).` : null,
          card.latestDate ? `${coverage}, latest ${longDate(card.latestDate)}.` : null,
        ],
        url,
      );
    }
  }
}

export function xIntentUrl(text: string): string {
  return `https://x.com/intent/tweet?text=${encodeURIComponent(text)}`;
}

/* --------------------------------------------------------- line breaking */

/** Advance width of every JetBrains Mono glyph, in em. */
const MONO_ADVANCE = 0.6;
/** Headlines are set slightly tight. */
export const HEADLINE_TRACKING = -0.027;

/** Characters of `fontSize` that fit across `width`. */
export function monoColumns(width: number, fontSize: number, tracking = 0): number {
  return Math.max(1, Math.floor(width / (fontSize * (MONO_ADVANCE + tracking))));
}

const WIDE = /[\u1100-\u115F\u2E80-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE6F\uFF00-\uFF60\uFFE0-\uFFE6\u{1F300}-\u{1FAFF}\u{20000}-\u{3FFFD}]/u;

function columns(text: string): number {
  let count = 0;
  for (const char of text) count += WIDE.test(char) ? 2 : 1;
  return count;
}

/** Greedy word wrap. A word longer than a line is split, so no line is ever too wide. */
export function wrapLines(text: string, cols: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const joined = line ? `${line} ${word}` : word;
    if (columns(joined) <= cols) {
      line = joined;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    for (const char of word) {
      if (line && columns(line + char) > cols) {
        lines.push(line);
        line = "";
      }
      line += char;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** At most `maxLines` lines. When text is left out, the last line ends in an ellipsis. */
export function clampLines(text: string, cols: number, maxLines: number): string[] {
  const lines = wrapLines(text, cols);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1];
  while (last && columns(last) > cols - 1) last = last.includes(" ") ? last.slice(0, last.lastIndexOf(" ")) : last.slice(0, -1);
  kept[maxLines - 1] = `${trimCut(last)}…`;
  return kept;
}

/** As many whole sentences as fit in `maxLines`, or the start of the first one. */
export function excerptLines(text: string, cols: number, maxLines: number): string[] {
  const sentences = splitSentences(text);
  for (let count = sentences.length; count > 1; count -= 1) {
    const lines = wrapLines(sentences.slice(0, count).join(" "), cols);
    if (lines.length <= maxLines) return lines;
  }
  return clampLines(sentences[0] ?? "", cols, maxLines);
}

interface HeadlineBox {
  width: number;
  /** Largest first. */
  sizes: number[];
  maxLines: number;
  /** Room for the block, in pixels, at `leading` times the font size per line. */
  maxHeight?: number;
  leading?: number;
}

/** The largest of `sizes` that sets the text in the box, with lines of similar length. */
export function fitHeadline(
  text: string,
  { width, sizes, maxLines, maxHeight = Infinity, leading = 1 }: HeadlineBox,
): { fontSize: number; lines: string[] } {
  const cols = (size: number) => monoColumns(width, size, HEADLINE_TRACKING);
  const room = (size: number) => Math.max(1, Math.min(maxLines, Math.floor(maxHeight / (size * leading))));
  const longestWord = Math.max(0, ...text.split(/\s+/).map(columns));
  const fits = (size: number) => longestWord <= cols(size) && wrapLines(text, cols(size)).length <= room(size);
  const fontSize = sizes.find(fits) ?? sizes[sizes.length - 1];
  let lines = clampLines(text, cols(fontSize), room(fontSize));
  // Narrow the measure while the line count holds, so no word is left alone on the last line.
  if (fits(fontSize)) {
    for (let narrower = cols(fontSize) - 1; narrower >= longestWord; narrower -= 1) {
      const tighter = wrapLines(text, narrower);
      if (tighter.length > lines.length) break;
      lines = tighter;
    }
  }
  return { fontSize, lines };
}
