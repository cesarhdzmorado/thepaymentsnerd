import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { CommandPalette } from "@/components/home/CommandPalette";
import { EditionStatus, editionStatusDate } from "@/components/home/HomeSections";
import { StructuredData } from "@/components/StructuredData";
import { Sparkline } from "@/components/trends/Sparkline";
import { TrendSubscribe } from "@/components/trends/TrendSubscribe";
import { SITE_URL, trendPath, trendUrl } from "@/lib/seo";
import { breadcrumbJsonLd, trendCollectionJsonLd } from "@/lib/structuredData";
import { getPageArchive } from "@/lib/trendArchive";
import { milestoneCountdown, milestoneDateLabel, SPARKLINE_WEEKS, splitMilestones, trendStats } from "@/lib/trends";

export const revalidate = 900;

const TITLE = "Payments trends | /thepaymentsnerd";
const DESCRIPTION =
  "The payments trends we track every day: how much coverage each one is getting, every story we have run on it, and the dates coming next.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/trends" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/trends", siteName: "/thepaymentsnerd", type: "website" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

export default async function TrendsPage() {
  const archive = await getPageArchive();
  const now = new Date();
  const rows = archive.trends.map((trend) => ({
    trend,
    stats: trendStats(archive.storiesByTrend.get(trend.slug) ?? [], now),
    next: splitMilestones(trend.milestones, now).upcoming[0],
  }));
  const tagged = archive.stories.filter((story) => story.tags.length > 0).length;

  return (
    <>
      <StructuredData
        data={[
          trendCollectionJsonLd({
            name: "Payments trends",
            url: `${SITE_URL}/trends`,
            description: DESCRIPTION,
            items: archive.trends.map(({ name, slug }) => ({ name, url: trendUrl(slug) })),
            dateModified: archive.issues[0]?.date,
          }),
          breadcrumbJsonLd([
            { name: "Home", url: SITE_URL },
            { name: "Trends", url: `${SITE_URL}/trends` },
          ]),
        ]}
      />
      <div className="mx-auto w-full max-w-[1180px] px-[18px] sm:px-10">
        <EditionStatus label="trend radar" storyCount={tagged} issueCount={archive.issues.length}>
          <CommandPalette commands={[]} showOnTouch />
        </EditionStatus>

        <header className="py-[26px] sm:py-[34px]">
          <h1 className="font-mono text-[length:var(--fs-display)] font-bold leading-[var(--lh-display)] tracking-[var(--ls-display)] text-[var(--text-strong)]">
            payments trends
          </h1>
          <p className="mt-4 max-w-[62ch] font-sans text-[length:var(--fs-dek)] leading-[var(--lh-dek)] text-[var(--text-soft)]">
            {rows.length > 0 ? `${rows.length} trends we track every day.` : "The trends we track every day."} Open one for
            every story we have run on it and the dates coming next.
          </p>
        </header>

        {rows.length === 0 ? (
          <p className="rounded-[3px] border border-dashed border-[var(--border-strong)] px-6 py-[22px] font-mono text-[length:var(--fs-label)] text-[var(--muted)]">
            the radar is being recalibrated. browse the <Link href="/archive" className="text-[var(--link)] underline underline-offset-4">archive</Link> in the meantime.
          </p>
        ) : (
          <section aria-labelledby="radar">
            <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 id="radar" className="font-mono text-[14px] font-bold text-[var(--text-strong)]">on the radar</h2>
              <span className="font-mono text-[length:var(--fs-label)] text-[var(--muted)]">
                stories per week, last {SPARKLINE_WEEKS} weeks
              </span>
            </div>
            <ul className="overflow-hidden rounded-[3px] border border-[var(--border)] bg-[var(--surface)]">
              {rows.map(({ trend, stats, next }, index) => (
                <li
                  key={trend.slug}
                  className="group relative grid gap-x-6 gap-y-3 border-t border-[var(--border)] px-[18px] py-5 first:border-t-0 hover:bg-[var(--surface-raised)] lg:grid-cols-[28px_minmax(0,1fr)_180px_170px] md:px-6"
                >
                  <span className="hidden pt-0.5 font-mono text-[length:var(--fs-label)] text-[var(--accent)] lg:block">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-mono text-[17px] font-bold leading-[1.35] tracking-[-0.02em] text-[var(--text-strong)]">
                      {/* The link covers the whole row. */}
                      <Link href={trendPath(trend.slug)} className="after:absolute after:inset-0 group-hover:text-[var(--accent)]">
                        {trend.name}
                      </Link>
                    </h3>
                    <p className="mt-1.5 font-mono text-[12px] leading-[1.6] text-[var(--muted)]">
                      {next ? (
                        <>
                          <span className="text-[var(--accent)]">next</span> {milestoneDateLabel(next)} ({milestoneCountdown(next, now)}):{" "}
                          <span className="text-[var(--text-soft)]">{next.event}</span>
                        </>
                      ) : (
                        "no dated milestone yet"
                      )}
                    </p>
                  </div>
                  <div>
                    <Sparkline weekly={stats.weekly} label={trend.shortName} />
                    <p className="mt-1.5 font-mono text-[12px] text-[var(--muted)]">peak {Math.max(...stats.weekly)} a week</p>
                  </div>
                  <div className="flex flex-wrap items-baseline gap-x-3 font-mono text-[12px] leading-[1.6] text-[var(--muted)] lg:block lg:text-right">
                    <p>
                      <b className="text-[17px] font-bold tabular-nums text-[var(--text-strong)]">{stats.total}</b>{" "}
                      {stats.total === 1 ? "story" : "stories"}
                    </p>
                    <p>
                      {stats.last30} in 30 days · {stats.momentum}
                    </p>
                    <p>{stats.latestDate ? `latest ${editionStatusDate(stats.latestDate).split(" ").slice(1).join(" ")}` : "no coverage yet"}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="mt-9">
          <TrendSubscribe heading="get tomorrow’s signals in your inbox" source="trends" />
        </div>
      </div>
      <Footer />
    </>
  );
}
