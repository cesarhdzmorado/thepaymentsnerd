import { getPageArchive } from "@/lib/trendArchive";
import { OG_SIZE, trendOgImage } from "@/lib/trendOg";
import { trendStats } from "@/lib/trends";

export const alt = "/thepaymentsnerd payments trends";
export const size = OG_SIZE;
export const contentType = "image/png";
export const revalidate = 3600;

export default async function Image() {
  const archive = await getPageArchive();
  const tagged = archive.stories.filter((story) => story.tags.length > 0);
  return trendOgImage({
    corner: "trend radar",
    eyebrow: archive.trends.length ? `${archive.trends.length} trends · tracked daily` : "tracked daily",
    headline: "Payments trends: the coverage, the key dates, what to watch",
    footer: `${tagged.length} stories · sources linked`,
    weekly: trendStats(tagged, new Date()).weekly,
  });
}
