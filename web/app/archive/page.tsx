export const revalidate = 900;

import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { CommandPalette } from "@/components/home/CommandPalette";
import { ArchiveIssueList } from "@/components/ArchiveIssueList";
import { StructuredData } from "@/components/StructuredData";
import { supabase } from "@/lib/supabaseClient";
import type { NewsletterContent } from "@/components/home/HomeSections";
import { formatIssueDate } from "@/lib/archive";
import { sanitizeNewsletterContent } from "@/lib/internalNotes";
import { getPublishedIssueCount } from "@/lib/issueCount";
import { collectionPageJsonLd } from "@/lib/structuredData";

export const metadata: Metadata = {
  title: "Archive | /thepaymentsnerd",
  description: "Every prior issue of /thepaymentsnerd, archived by month.",
  alternates: { canonical: "/archive" },
  openGraph: {
    title: "Archive | /thepaymentsnerd",
    description: "Every prior issue of /thepaymentsnerd, archived by month.",
    url: "/archive",
  },
};

interface ArchiveEntry {
  publication_date: string;
  content: NewsletterContent;
}

async function getArchiveIndex() {
  const [{ data: dates, error: datesError }, { data: recent, error: recentError }] = await Promise.all([
    supabase.from("newsletters").select("publication_date").order("publication_date", { ascending: false }).limit(5000),
    supabase.from("newsletters").select("publication_date, content").order("publication_date", { ascending: false }).limit(30),
  ]);
  if (datesError) throw new Error(`Unable to fetch archive dates: ${datesError.message}`);
  if (recentError) throw new Error(`Unable to fetch recent archive: ${recentError.message}`);
  return {
    dates: (dates ?? []) as { publication_date: string }[],
    recent: ((recent ?? []) as ArchiveEntry[]).map((entry) => ({
      ...entry,
      content: sanitizeNewsletterContent(entry.content),
    })),
  };
}

function getMonths(dates: { publication_date: string }[]) {
  const months = new Map<string, { year: string; month: string; label: string; count: number }>();
  for (const { publication_date } of dates) {
    const { monthKey, monthLabel } = formatIssueDate(publication_date);
    const existing = months.get(monthKey);
    if (existing) existing.count += 1;
    else {
      const [year, month] = monthKey.split("-");
      months.set(monthKey, { year, month, label: monthLabel, count: 1 });
    }
  }
  return [...months.values()];
}

export default async function ArchivePage() {
  const [{ dates, recent }, issueCount] = await Promise.all([
    getArchiveIndex(),
    getPublishedIssueCount(supabase),
  ]);
  const months = getMonths(dates);
  return (
    <>
      <StructuredData
        data={collectionPageJsonLd(
          "The Payments Nerd archive",
          "https://www.thepaymentsnerd.co/archive",
          recent.map((entry) => ({ publication_date: entry.publication_date, title: entry.content.news?.[0]?.title })),
        )}
      />
      <div className="mx-auto w-full max-w-[1180px] px-[18px] sm:px-10">
        <div className="flex flex-wrap items-center gap-x-[22px] gap-y-1.5 border-b border-dashed border-[var(--border)] py-3.5 font-mono text-[12px] leading-normal text-[var(--muted)]">
          <span>
            <b className="font-medium text-[var(--accent)]">●</b> archive
          </span>
          {issueCount != null ? (
            <span>
              {issueCount} {issueCount === 1 ? "issue" : "issues"}
            </span>
          ) : null}
          <span>sources linked</span>
          <CommandPalette commands={[]} showOnTouch />
        </div>

        <header className="py-[26px] sm:py-[34px]">
          <h1 className="font-mono text-[length:var(--fs-display)] font-bold leading-[var(--lh-display)] tracking-[var(--ls-display)] text-[var(--text-strong)]">
            archive
          </h1>
          <p className="mt-4 max-w-[62ch] font-sans text-[length:var(--fs-dek)] leading-[var(--lh-dek)] text-[var(--text-soft)]">
            Every daily briefing since we started publishing.
            {issueCount != null ? ` ${issueCount} issues archived.` : null}
          </p>
        </header>

        <section aria-labelledby="recent-issues" className="mb-9">
          <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 id="recent-issues" className="font-mono text-[14px] font-bold text-[var(--text-strong)]">
              latest issues
            </h2>
            <span className="font-mono text-[length:var(--fs-label)] text-[var(--muted)]">
              {recent.length} most recent
            </span>
          </div>
          <ArchiveIssueList entries={recent} />
        </section>

        <section aria-labelledby="browse-months">
          <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 id="browse-months" className="font-mono text-[14px] font-bold text-[var(--text-strong)]">
              browse by month
            </h2>
            <span className="font-mono text-[length:var(--fs-label)] text-[var(--muted)]">
              {months.length} {months.length === 1 ? "month" : "months"}
            </span>
          </div>
          <ul className="overflow-hidden rounded-[3px] border border-[var(--border)] bg-[var(--surface)]">
            {months.map((item) => (
              <li key={`${item.year}-${item.month}`} className="border-t border-[var(--border)] first:border-t-0">
                <Link
                  href={`/archive/${item.year}/${item.month}`}
                  className="flex min-h-11 items-center justify-between gap-4 px-[18px] py-4 hover:bg-[var(--surface-raised)] md:px-6"
                >
                  <span className="font-mono text-[17px] font-bold leading-[1.35] tracking-[-0.02em] text-[var(--text-strong)]">
                    {item.label.toLowerCase()}
                  </span>
                  <span className="shrink-0 font-mono text-[12px] leading-[1.6] text-[var(--muted)]">
                    {item.count} {item.count === 1 ? "issue" : "issues"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <Footer />
    </>
  );
}
