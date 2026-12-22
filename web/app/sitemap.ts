import type { MetadataRoute } from "next";
import { supabase } from "@/lib/supabaseClient";
import { issueUrl, SITE_URL, trendUrl } from "@/lib/seo";
import { getTrendArchive } from "@/lib/trendArchive";

export const revalidate = 900;

/** Trend pages, dated by their latest story. A failure here must not cost the issue URLs. */
async function trendPages(): Promise<MetadataRoute.Sitemap> {
  try {
    const { archive } = await getTrendArchive();
    if (archive.trends.length === 0) return [];
    const newest = (date?: string) => (date ? { lastModified: new Date(`${date}T07:00:00Z`) } : {});
    return [
      { url: `${SITE_URL}/trends`, changeFrequency: "daily", priority: 0.9, ...newest(archive.issues[0]?.date) },
      ...archive.trends.map(({ slug }) => ({
        url: trendUrl(slug),
        changeFrequency: "daily" as const,
        priority: 0.8,
        ...newest(archive.storiesByTrend.get(slug)?.[0]?.date),
      })),
    ];
  } catch (error) {
    console.error("Trend pages left out of the sitemap:", error);
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { data, error } = await supabase
    .from("newsletters")
    .select("publication_date")
    .order("publication_date", { ascending: false })
    .limit(5000);

  if (error) throw new Error(`Unable to generate sitemap: ${error.message}`);

  const staticPages: MetadataRoute.Sitemap = [
    { url: SITE_URL, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/archive`, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE_URL}/about`, changeFrequency: "yearly", priority: 0.6 },
    { url: `${SITE_URL}/system`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/privacy`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/legal`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/cookies`, changeFrequency: "yearly", priority: 0.2 },
  ];

  const issues: MetadataRoute.Sitemap = (data ?? []).map(({ publication_date }) => ({
    url: issueUrl(publication_date),
    lastModified: new Date(`${publication_date}T07:00:00Z`),
    changeFrequency: "never",
    priority: 0.7,
  }));

  const monthUrls: MetadataRoute.Sitemap = [
    ...new Set((data ?? []).map(({ publication_date }) => publication_date.slice(0, 7))),
  ].map((monthKey) => {
    const [year, month] = monthKey.split("-");
    return {
      url: `${SITE_URL}/archive/${year}/${month}`,
      changeFrequency: "monthly" as const,
      priority: 0.5,
    };
  });

  return [...staticPages, ...(await trendPages()), ...monthUrls, ...issues];
}
