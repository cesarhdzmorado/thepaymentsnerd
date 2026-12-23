import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Footer } from "@/components/Footer";
import { CommandPalette } from "@/components/home/CommandPalette";
import { ArchiveIssueList } from "@/components/ArchiveIssueList";
import { StructuredData } from "@/components/StructuredData";
import type { NewsletterContent } from "@/components/home/HomeSections";
import { isArchiveMonth, monthBounds } from "@/lib/archive";
import { sanitizeNewsletterContent } from "@/lib/internalNotes";
import { supabase } from "@/lib/supabaseClient";
import { collectionPageJsonLd } from "@/lib/structuredData";

export const revalidate = 900;
type MonthPageProps = { params: Promise<{ year: string; month: string }> };

function monthLabel(year: string, month: string): string {
  return new Date(`${year}-${month}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

export async function generateMetadata({ params }: MonthPageProps): Promise<Metadata> {
  const { year, month } = await params;
  if (!isArchiveMonth(year, month)) return { robots: { index: false, follow: false } };
  const label = monthLabel(year, month);
  return {
    title: `${label} Archive | /thepaymentsnerd`,
    description: `Payments news briefings published by /thepaymentsnerd in ${label}.`,
    alternates: { canonical: `/archive/${year}/${month}` },
    openGraph: {
      title: `${label} Archive | /thepaymentsnerd`,
      description: `Payments news briefings published by /thepaymentsnerd in ${label}.`,
      url: `/archive/${year}/${month}`,
    },
  };
}

export default async function ArchiveMonthPage({ params }: MonthPageProps) {
  const { year, month } = await params;
  if (!isArchiveMonth(year, month)) notFound();
  const { start, end } = monthBounds(year, month);
  const { data, error } = await supabase.from("newsletters").select("publication_date, content").gte("publication_date", start).lt("publication_date", end).order("publication_date", { ascending: false });
  if (error) throw new Error(`Unable to fetch monthly archive: ${error.message}`);
  const entries = ((data ?? []) as { publication_date: string; content: NewsletterContent }[]).map((entry) => ({
    ...entry,
    content: sanitizeNewsletterContent(entry.content),
  }));
  if (entries.length === 0) notFound();
  const label = monthLabel(year, month);
  return (
    <>
      <StructuredData
        data={collectionPageJsonLd(
          `${label} archive`,
          `https://www.thepaymentsnerd.co/archive/${year}/${month}`,
          entries.map((entry) => ({ publication_date: entry.publication_date, title: entry.content.news?.[0]?.title })),
        )}
      />
      <div className="mx-auto w-full max-w-[1180px] px-[18px] sm:px-10">
        <div className="flex flex-wrap items-center gap-x-[22px] gap-y-1.5 border-b border-dashed border-[var(--border)] py-3.5 font-mono text-[12px] leading-normal text-[var(--muted)]">
          <span>
            <b className="font-medium text-[var(--accent)]">●</b> archive
          </span>
          <span>
            {entries.length} {entries.length === 1 ? "issue" : "issues"}
          </span>
          <span>sources linked</span>
          <CommandPalette commands={[]} showOnTouch />
        </div>

        <header className="py-[26px] sm:py-[34px]">
          <Link
            href="/archive"
            className="inline-flex min-h-11 items-center font-mono text-[length:var(--fs-label)] text-[var(--muted)] hover:text-[var(--link)]"
          >
            ← full archive
          </Link>
          <h1 className="mt-1 font-mono text-[length:var(--fs-display)] font-bold leading-[var(--lh-display)] tracking-[var(--ls-display)] text-[var(--text-strong)]">
            {label.toLowerCase()}
          </h1>
          <p className="mt-4 max-w-[62ch] font-sans text-[length:var(--fs-dek)] leading-[var(--lh-dek)] text-[var(--text-soft)]">
            {entries.length} {entries.length === 1 ? "issue" : "issues"} published.
          </p>
        </header>
        <ArchiveIssueList entries={entries} />
      </div>
      <Footer />
    </>
  );
}
