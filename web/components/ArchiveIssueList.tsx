import Link from "next/link";
import type { NewsletterContent } from "@/components/home/HomeSections";
import { formatIssueDate } from "@/lib/archive";

type ArchiveEntry = { publication_date: string; content: NewsletterContent };

export function ArchiveIssueList({ entries }: { entries: ArchiveEntry[] }) {
  if (entries.length === 0) {
    return (
      <p className="rounded-[3px] border border-dashed border-[var(--border-strong)] px-6 py-[22px] font-mono text-[length:var(--fs-label)] text-[var(--muted)]">
        no issues archived yet.
      </p>
    );
  }
  return (
    <ul className="overflow-hidden rounded-[3px] border border-[var(--border)] bg-[var(--surface)]">
      {entries.map((entry) => {
        const { weekday, day, monthShort } = formatIssueDate(entry.publication_date);
        const lead = entry.content?.news?.[0];
        return (
          <li
            key={entry.publication_date}
            className="group relative grid min-h-11 grid-cols-[72px_minmax(0,1fr)] gap-x-6 gap-y-2 border-t border-[var(--border)] px-[18px] py-5 first:border-t-0 hover:bg-[var(--surface-raised)] md:px-6"
          >
            <div className="pt-0.5 font-mono text-[12px] leading-[1.6] text-[var(--muted)]">
              <div>
                {weekday.toLowerCase()} · {monthShort.toLowerCase()}
              </div>
              <div className="font-mono text-[24px] font-medium leading-none tracking-[-0.02em] text-[var(--text-strong)]">
                {day}
              </div>
            </div>
            <div className="min-w-0">
              <h3 className="font-mono text-[17px] font-bold leading-[1.35] tracking-[-0.02em] text-[var(--text-strong)]">
                <Link
                  href={`/issues/${entry.publication_date}`}
                  className="after:absolute after:inset-0 group-hover:text-[var(--accent)]"
                >
                  {lead?.title ?? "Issue missing a lead story"}
                </Link>
              </h3>
              {lead?.source?.name ? (
                <p className="mt-1.5 font-mono text-[12px] leading-[1.6] text-[var(--muted)]">
                  lead source: {lead.source.name}
                </p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
