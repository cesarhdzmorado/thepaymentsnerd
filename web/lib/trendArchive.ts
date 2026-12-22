/**
 * Server-side loading for the trend pages and archive search: the tracked
 * themes from ai/*.yml and every stored issue from Supabase. All computation is
 * in `trends.ts`.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { unstable_cache } from "next/cache";
import { getNewsletterRowsForMonth, getPublicationDates } from "@/lib/newsletters";
import {
  buildSearchIndex,
  buildTrendArchive,
  normalizeIssue,
  parseTrends,
  storyTrends,
  type ArchiveIssue,
  type SearchIndex,
  type StoryTrend,
  type TrendArchive,
  type TrendDefinition,
} from "@/lib/trends";

async function readSource(file: string): Promise<string> {
  try {
    return await readFile(file, "utf-8");
  } catch (error) {
    console.error(`Trend source unavailable: ${file}`, error);
    return "";
  }
}

/** The tracked themes. Empty, never a throw, when ai/config.yml cannot be used. */
export async function loadTrends(): Promise<TrendDefinition[]> {
  const [config, calendar] = await Promise.all([
    readSource(path.join(process.cwd(), "../ai/config.yml")),
    readSource(path.join(process.cwd(), "../ai/calendar.yml")),
  ]);
  return parseTrends(config, calendar);
}

/**
 * Trend links for the stories of one issue, in story order. Reads only the
 * trend definitions, not the archive. The links are an extra: on any failure
 * there are none, and the issue renders without them.
 */
export async function loadStoryTrends(stories: unknown[]): Promise<StoryTrend[][]> {
  try {
    return storyTrends(stories, await loadTrends());
  } catch (error) {
    console.error("Trend links left off the issue:", error);
    return [];
  }
}

const DAY = 86_400;

/**
 * Normalised issues, cached one month at a time. A month is well under the 2 MB
 * limit on a cache entry, and `version` changes when an issue is added, so a new
 * edition refetches only its own month.
 */
function loadMonth(month: string, version: string, isLatest: boolean): Promise<ArchiveIssue[]> {
  return unstable_cache(
    async () => (await getNewsletterRowsForMonth(month)).flatMap((row) => normalizeIssue(row) ?? []),
    ["trend-archive", "v1", month, version],
    { revalidate: isLatest ? 900 : DAY },
  )();
}

async function loadIssues(): Promise<ArchiveIssue[]> {
  const months = new Map<string, string[]>();
  for (const date of await getPublicationDates()) {
    const month = date.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), date]);
  }
  const loaded = await Promise.all(
    [...months].map(([month, dates], index) => loadMonth(month, `${dates.length}-${dates[0]}`, index === 0)),
  );
  return loaded.flat();
}

interface LoadedArchive {
  archive: TrendArchive;
  search: () => SearchIndex;
}

const MEMO_MS = 5 * 60_000;
let memo: { at: number; value: Promise<LoadedArchive> } | null = null;

async function build(): Promise<LoadedArchive> {
  const trends = await loadTrends();
  // An empty list means the source file is broken or missing. Fail, so nothing
  // caches it: a refreshing page keeps its last good copy and search answers
  // 503. During a build, allow it so a bad file cannot block the daily deploy.
  if (trends.length === 0 && process.env.NEXT_PHASE !== "phase-production-build") {
    throw new Error("No tracked trends could be loaded from ai/config.yml");
  }
  const issues = await loadIssues();
  const archive = buildTrendArchive(trends, issues);
  let index: SearchIndex | null = null;
  return { archive, search: () => (index ??= buildSearchIndex(archive)) };
}

/**
 * Tagging the archive takes a few hundred milliseconds, so a warm server reuses
 * it. A failed load is forgotten, so the next request tries again.
 */
export function getTrendArchive(): Promise<LoadedArchive> {
  if (memo && Date.now() - memo.at < MEMO_MS) return memo.value;
  const entry = { at: Date.now(), value: build() };
  memo = entry;
  entry.value.catch(() => {
    if (memo === entry) memo = null;
  });
  return entry.value;
}

/** The archive for a page, without the search index. */
export async function getPageArchive(): Promise<TrendArchive> {
  return (await getTrendArchive()).archive;
}
