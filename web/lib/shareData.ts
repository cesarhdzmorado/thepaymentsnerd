/**
 * The published records behind the share cards. Everything a card or a post
 * says comes from here: an issue in Supabase or a tracked trend.
 */
import { unstable_cache } from "next/cache";
import type { Newsletter } from "@/components/home/HomeSections";
import { parseCuriosityFact } from "@/lib/curiosityFact";
import { getNewsletterByDate, getRecentNewsletters } from "@/lib/newsletters";
import { buildXPostDrafts, splitSentences, type ShareCard, type ShareTarget } from "@/lib/shareCopy";
import type { StudioIssue, StudioTrend } from "@/lib/shareStudio";
import { getTrendArchive, loadStoryTrends } from "@/lib/trendArchive";
import {
  milestoneDateLabel,
  milestoneStatus,
  normalizeSource,
  splitMilestones,
  trendStats,
  type StoryTrend,
  type TrendArchive,
} from "@/lib/trends";

export const CARD_WEEKS = 12;
const CARD_TRENDS = 2;
const STUDIO_ISSUES = 30;

type CardOf<Kind extends ShareCard["kind"]> = Extract<ShareCard, { kind: Kind }>;

/** Story `story` as the site numbers it, from 1. Null when the issue has no such story. */
export function storyCard(newsletter: Newsletter, story: number, trends: StoryTrend[] = []): CardOf<"story"> | null {
  const stories = newsletter.content.news ?? [];
  const item = stories[story - 1];
  const title = item?.title?.trim();
  if (!title) return null;
  return {
    kind: "story",
    date: newsletter.publication_date,
    story,
    total: stories.length,
    title,
    body: item.body?.trim() ?? "",
    sourceName: normalizeSource(item.source).name,
    trends: trends.slice(0, CARD_TRENDS).map(({ label }) => label),
  };
}

export function issueCard(newsletter: Newsletter): CardOf<"issue"> | null {
  const titles = (newsletter.content.news ?? []).map(({ title }) => title?.trim()).filter(Boolean);
  return titles.length ? { kind: "issue", date: newsletter.publication_date, titles } : null;
}

export function curiosityCard(newsletter: Newsletter): CardOf<"curiosity"> | null {
  const { curiosity } = newsletter.content;
  const text = curiosity?.text?.trim();
  if (!text) return null;
  const fact = parseCuriosityFact(text, curiosity.source);
  // An irregular citation can leave the parser with the whole text as its hook.
  const hook = splitSentences(fact.hook)[0];
  if (!hook) return null;
  return {
    kind: "curiosity",
    date: newsletter.publication_date,
    // On its own card the year must belong to the sentence under it, not to one left out.
    year: fact.year && splitSentences(text)[0].includes(fact.year) ? fact.year : null,
    country: fact.country,
    hook,
    sourceName: fact.citation?.name.replace(/[\s,;:(–—-]*https?:\/\/\S+/g, "").trim() || null,
  };
}

export function trendCard(archive: TrendArchive, slug: string, now: Date): CardOf<"trend"> | null {
  const trend = archive.trends.find((item) => item.slug === slug);
  if (!trend) return null;
  const stats = trendStats(archive.storiesByTrend.get(slug) ?? [], now, CARD_WEEKS);
  const next = splitMilestones(trend.milestones, now).upcoming[0];
  return {
    kind: "trend",
    slug,
    name: trend.name,
    overview: trend.overview,
    total: stats.total,
    latestDate: stats.latestDate,
    weekly: stats.weekly,
    // The date, not a countdown: a saved image cannot count down.
    next: next ? { date: milestoneDateLabel(next), status: milestoneStatus(next), event: next.event } : null,
  };
}

/** The record for one card. Null when it was never published; throws when the trends cannot be read. */
export async function loadShareCard(target: ShareTarget): Promise<ShareCard | null> {
  if (target.kind === "trend") return trendCard((await getTrendArchive()).archive, target.slug, new Date());
  const newsletter = await getNewsletterByDate(target.date);
  if (!newsletter) return null;
  if (target.kind === "issue") return issueCard(newsletter);
  if (target.kind === "curiosity") return curiosityCard(newsletter);
  const card = storyCard(newsletter, target.story);
  if (!card) return null;
  const trends = await loadStoryTrends(newsletter.content.news);
  return storyCard(newsletter, target.story, trends[target.story - 1]);
}

const recentNewsletters = unstable_cache(() => getRecentNewsletters(STUDIO_ISSUES), ["share-studio", "v1"], { revalidate: 900 });

function studioIssue(newsletter: Newsletter): StudioIssue | null {
  const issue = issueCard(newsletter);
  if (!issue) return null;
  const curiosity = curiosityCard(newsletter);
  return {
    date: newsletter.publication_date,
    draft: buildXPostDrafts(issue),
    curiosityDraft: curiosity ? buildXPostDrafts(curiosity) : null,
    stories: (newsletter.content.news ?? []).flatMap((_, index) => {
      const card = storyCard(newsletter, index + 1);
      return card ? { story: card.story, title: card.title, draft: buildXPostDrafts(card) } : [];
    }),
  };
}

async function studioIssues(requestedDate: string | null): Promise<StudioIssue[]> {
  const recent = await recentNewsletters().catch((error) => {
    console.error("Recent issues unavailable for the share studio:", error);
    return [] as Newsletter[];
  });
  // A link from an older issue, or one newer than the cached list, still opens on that issue.
  const missing = requestedDate && !recent.some((item) => item.publication_date === requestedDate);
  const requested = missing ? await getNewsletterByDate(requestedDate) : null;
  return [...recent, ...(requested ? [requested] : [])]
    .sort((a, b) => b.publication_date.localeCompare(a.publication_date))
    .flatMap((newsletter) => studioIssue(newsletter) ?? []);
}

async function studioTrends(): Promise<StudioTrend[]> {
  try {
    const { archive } = await getTrendArchive();
    const now = new Date();
    return archive.trends.flatMap(({ slug, name }) => {
      const card = trendCard(archive, slug, now);
      return card ? { slug, name, draft: buildXPostDrafts(card) } : [];
    });
  } catch (error) {
    console.error("Trends unavailable for the share studio:", error);
    return [];
  }
}

/** Every choice the studio offers, with the post for each, so switching needs no round trip. */
export async function loadStudio(requestedDate: string | null): Promise<{ issues: StudioIssue[]; trends: StudioTrend[] }> {
  const [issues, trends] = await Promise.all([studioIssues(requestedDate), studioTrends()]);
  return { issues, trends };
}
