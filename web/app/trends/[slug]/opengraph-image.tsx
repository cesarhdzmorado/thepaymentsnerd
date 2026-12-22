import { getPageArchive } from "@/lib/trendArchive";
import { OG_SIZE, trendOgImage } from "@/lib/trendOg";
import { milestoneCountdown, splitMilestones, trendStats } from "@/lib/trends";

export const alt = "/thepaymentsnerd trend dossier";
export const size = OG_SIZE;
export const contentType = "image/png";
export const revalidate = 3600;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const archive = await getPageArchive();
  const trend = archive.trends.find((item) => item.slug === slug);
  const now = new Date();
  const stats = trendStats(archive.storiesByTrend.get(slug) ?? [], now);
  const next = trend ? splitMilestones(trend.milestones, now).upcoming[0] : undefined;

  return trendOgImage({
    corner: "trend dossier",
    eyebrow: next ? `next milestone ${milestoneCountdown(next, now)}` : "on the radar",
    headline: trend?.name ?? "Payments trends",
    footer: `${stats.total} ${stats.total === 1 ? "story" : "stories"} · sources linked`,
    weekly: stats.weekly,
  });
}
