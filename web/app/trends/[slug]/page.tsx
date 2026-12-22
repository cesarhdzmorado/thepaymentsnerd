import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Footer } from "@/components/Footer";
import { CommandPalette } from "@/components/home/CommandPalette";
import { EditionStatus, editionStatusDate } from "@/components/home/HomeSections";
import { ShareCardLink } from "@/components/share/ShareCardLink";
import { StructuredData } from "@/components/StructuredData";
import { CoverageTimeline } from "@/components/trends/CoverageTimeline";
import { MilestoneRail } from "@/components/trends/MilestoneRail";
import { Sparkline } from "@/components/trends/Sparkline";
import { TrendSubscribe } from "@/components/trends/TrendSubscribe";
import { issueUrl, SITE_URL, trendPath, trendUrl, truncateAtWord } from "@/lib/seo";
import { breadcrumbJsonLd, trendCollectionJsonLd } from "@/lib/structuredData";
import { getPageArchive, loadTrends } from "@/lib/trendArchive";
import {
  inlineTrendName,
  milestoneCountdown,
  relatedTrends,
  SPARKLINE_WEEKS,
  splitMilestones,
  subscribeHeading,
  trendStats,
  type TrendDefinition,
} from "@/lib/trends";

export const revalidate = 900;

type TrendPageProps = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return (await loadTrends()).map(({ slug }) => ({ slug }));
}

function describe(trend: TrendDefinition, stories: number): string {
  return truncateAtWord(`${trend.name}: ${stories} stories from the daily briefing, key dates and what to watch. ${trend.overview}`.trim(), 160);
}

export async function generateMetadata({ params }: TrendPageProps): Promise<Metadata> {
  const { slug } = await params;
  const archive = await getPageArchive();
  const trend = archive.trends.find((item) => item.slug === slug);
  if (!trend) return { robots: { index: false, follow: false } };

  const title = `${trend.name}: news and key dates | /thepaymentsnerd`;
  const description = describe(trend, archive.storiesByTrend.get(slug)?.length ?? 0);
  return {
    title,
    description,
    alternates: { canonical: trendPath(slug) },
    openGraph: { type: "website", title, description, url: trendUrl(slug), siteName: "/thepaymentsnerd" },
    twitter: { card: "summary_large_image", title, description },
  };
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="bg-[var(--surface)] px-[18px] py-4">
      <dt className="font-mono text-[12px] leading-[1.5] text-[var(--muted)]">{label}</dt>
      <dd className="mt-1 font-mono text-[20px] font-bold leading-[1.3] tracking-[-0.03em] text-[var(--text-strong)]">
        {value}
        {note ? <span className="block text-[12px] font-normal tracking-normal text-[var(--muted)]">{note}</span> : null}
      </dd>
    </div>
  );
}

export default async function TrendPage({ params }: TrendPageProps) {
  const { slug } = await params;
  const archive = await getPageArchive();
  const trend = archive.trends.find((item) => item.slug === slug);
  if (!trend) notFound();

  const now = new Date();
  const stories = archive.storiesByTrend.get(slug) ?? [];
  const stats = trendStats(stories, now);
  const next = splitMilestones(trend.milestones, now).upcoming[0];
  const related = relatedTrends(archive, slug);

  return (
    <>
      <StructuredData
        data={[
          trendCollectionJsonLd({
            name: trend.name,
            url: trendUrl(slug),
            description: describe(trend, stories.length),
            about: [trend.name, "payments"],
            items: stories.slice(0, 20).map((story) => ({ name: story.title, url: issueUrl(story.date) })),
            dateModified: stats.latestDate,
          }),
          breadcrumbJsonLd([
            { name: "Home", url: SITE_URL },
            { name: "Trends", url: `${SITE_URL}/trends` },
            { name: trend.name, url: trendUrl(slug) },
          ]),
        ]}
      />
      <div className="mx-auto w-full max-w-[1180px] px-[18px] sm:px-10">
        <EditionStatus label="trend dossier" storyCount={stories.length}>
          {next ? (
            // On a phone the rail comes after the stories; this is the way straight to it.
            <a href="#milestones" className="inline-flex min-h-11 items-center underline decoration-1 underline-offset-4 hover:text-[var(--link)] md:min-h-0">
              next milestone {milestoneCountdown(next, now)}
            </a>
          ) : (
            <span>no dated milestone yet</span>
          )}
          <CommandPalette commands={[]} showOnTouch />
        </EditionStatus>

        <header className="grid gap-x-10 gap-y-6 py-[26px] sm:py-[34px] lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-5">
              <Link href="/trends" className="inline-flex min-h-11 items-center font-mono text-[length:var(--fs-label)] text-[var(--muted)] hover:text-[var(--link)]">
                ← all trends
              </Link>
              <ShareCardLink target={{ kind: "trend", slug }} subject={trend.name} />
            </div>
            <h1 className="mt-1 font-mono text-[length:var(--fs-display)] font-bold leading-[var(--lh-display)] tracking-[var(--ls-display)] text-[var(--text-strong)] [overflow-wrap:anywhere]">
              {trend.name}
            </h1>
            {trend.overview ? (
              <p className="mt-5 max-w-[64ch] border-l-2 border-[var(--accent)] pl-4 font-sans text-[length:var(--fs-dek)] leading-[var(--lh-dek)] text-[var(--text-soft)] md:pl-5">
                {trend.overview}
              </p>
            ) : null}
          </div>
          {trend.watchFor.length ? (
            <div className="lg:pt-[52px]">
              <h2 className="font-mono text-[14px] font-bold text-[var(--text-strong)]">what to watch</h2>
              <ul className="mt-3 space-y-2 font-sans text-[15px] leading-[1.5] text-[var(--text-soft)]">
                {trend.watchFor.map((item) => (
                  <li key={item} className="grid grid-cols-[18px_minmax(0,1fr)]">
                    <span aria-hidden="true" className="font-mono text-[var(--accent)]">→</span>
                    <span className="first-letter:uppercase">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </header>

        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[3px] border border-[var(--border)] bg-[var(--border)] lg:grid-cols-4">
          <Stat label="stories in the archive" value={String(stats.total)} />
          <Stat label="last 30 days" value={String(stats.last30)} note={`${stats.prior30} in the 30 days before · ${stats.momentum}`} />
          <Stat label="latest coverage" value={stats.latestDate ? editionStatusDate(stats.latestDate) : "none yet"} />
          <div className="bg-[var(--surface)] px-[18px] py-4">
            <dt className="mb-2 font-mono text-[12px] leading-[1.5] text-[var(--muted)]">
              per week, last {SPARKLINE_WEEKS} weeks · peak {Math.max(...stats.weekly)}
            </dt>
            <dd>
              <Sparkline weekly={stats.weekly} label={trend.shortName} />
            </dd>
          </div>
        </dl>

        <div className="mt-6">
          <TrendSubscribe
            heading={subscribeHeading(inlineTrendName(trend.shortName))}
            source={`trend:${slug}`}
          />
        </div>

        <div className="mt-10 grid items-start gap-8 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)] lg:gap-6">
          {/* Source order is reading order: stories first on a phone, side by side from lg. */}
          <div className="min-w-0">
            <CoverageTimeline stories={stories} />
          </div>
          <aside className="lg:pt-[35px]">
            <MilestoneRail milestones={trend.milestones} now={now} />
          </aside>
        </div>

        {related.length ? (
          <nav aria-labelledby="related" className="mt-10 sm:mt-14">
            <h2 id="related" className="mb-3.5 font-mono text-[14px] font-bold text-[var(--text-strong)]">related trends</h2>
            <ul className="grid gap-px overflow-hidden rounded-[3px] border border-[var(--border)] bg-[var(--border)] md:grid-cols-3">
              {related.map(({ trend: other, shared }) => (
                <li key={other.slug} className="bg-[var(--surface)] hover:bg-[var(--surface-raised)]">
                  <Link href={trendPath(other.slug)} className="block h-full px-[18px] py-5">
                    <span className="block font-mono text-[16px] font-bold leading-[1.35] tracking-[-0.02em] text-[var(--text-strong)]">
                      {other.name}
                    </span>
                    <span className="mt-2 block font-mono text-[12px] text-[var(--muted)]">
                      {shared > 0 ? `${shared} shared ${shared === 1 ? "story" : "stories"}` : "also on the radar"}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </div>
      <Footer />
    </>
  );
}
