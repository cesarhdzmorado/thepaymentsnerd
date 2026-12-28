/**
 * Trend pills and the coming-up rail for the daily email. Missing or unreadable
 * YAML yields empty extras so a send never fails on the calendar or tagger.
 */
import { loadTrends } from "@/lib/trendSources";
import {
  comingUpMilestones,
  storyTrends,
  type ComingUpMilestone,
  type StoryTrend,
} from "@/lib/trends";

export interface DailyEmailTrendExtras {
  storyTrends: StoryTrend[][];
  comingUp: ComingUpMilestone[];
}

export async function loadDailyEmailTrendExtras(
  stories: unknown[],
  publicationDate: string,
): Promise<DailyEmailTrendExtras> {
  const empty: DailyEmailTrendExtras = {
    storyTrends: Array.isArray(stories) ? stories.map(() => []) : [],
    comingUp: [],
  };
  try {
    const trends = await loadTrends();
    if (trends.length === 0) return empty;
    return {
      storyTrends: storyTrends(stories, trends),
      comingUp: comingUpMilestones(trends, publicationDate),
    };
  } catch (error) {
    console.error("Daily email trend extras left off:", error);
    return empty;
  }
}
