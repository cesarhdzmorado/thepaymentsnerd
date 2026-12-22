import Link from "next/link";
import { trendPath } from "@/lib/seo";
import type { StoryTrend } from "@/lib/trends";

/** Links from a story to the trends it is tagged with. Nothing when there are none. */
export function TrendPills({ trends, className = "" }: { trends?: StoryTrend[]; className?: string }) {
  if (!trends?.length) return null;
  return (
    <ul aria-label="Trends in this story" className={`flex flex-wrap gap-x-2 ${className}`}>
      {trends.map(({ slug, name, label }) => (
        <li key={slug}>
          {/* The link is taller than the pill it draws, for a 44px tap target. */}
          <Link
            href={trendPath(slug)}
            prefetch={false}
            title={name}
            className="group/pill inline-flex min-h-11 items-center rounded-[3px] font-mono text-[12px] leading-[1.4] text-[var(--muted)] sm:min-h-9"
          >
            <span className="rounded-[3px] border border-[var(--border-strong)] px-2 py-[3px] transition-colors group-hover/pill:border-[var(--accent)] group-hover/pill:text-[var(--accent)]">
              {label}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
