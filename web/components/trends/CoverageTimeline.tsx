import Link from "next/link";
import { formatIssueDate } from "@/lib/archive";
import { issuePath } from "@/lib/seo";
import type { TaggedStory } from "@/lib/trends";

/** Stories shown with their summary. Older ones are listed by headline. */
const FULL_STORIES = 20;

function byMonth(stories: TaggedStory[]) {
  const months = new Map<string, { label: string; stories: TaggedStory[] }>();
  for (const story of stories) {
    const { monthKey, monthLabel } = formatIssueDate(story.date);
    const month = months.get(monthKey) ?? { label: monthLabel.toLowerCase(), stories: [] };
    month.stories.push(story);
    months.set(monthKey, month);
  }
  return [...months.entries()];
}

function StoryRow({ story }: { story: TaggedStory }) {
  const { weekday, day } = formatIssueDate(story.date);
  return (
    <li className="grid grid-cols-[52px_minmax(0,1fr)] gap-x-3 border-t border-[var(--border)] px-[18px] py-[18px] first:border-t-0 md:grid-cols-[72px_minmax(0,1fr)] md:px-6">
      <time dateTime={story.date} className="pt-[3px] font-mono text-[12px] leading-[1.6] text-[var(--muted)]">
        <span className="text-[var(--accent)]">{day}</span> {weekday.toLowerCase()}
      </time>
      <div className="min-w-0">
        <h4 className="font-mono text-[16px] font-bold leading-[1.4] tracking-[-0.02em] text-[var(--text-strong)]">
          <Link href={issuePath(story.date)} prefetch={false} className="hover:text-[var(--link)]">
            {story.title}
          </Link>
        </h4>
        {story.summary ? (
          <p className="mt-2 max-w-[68ch] font-sans text-[15px] leading-[1.6] text-[var(--text-soft)]">{story.summary}</p>
        ) : null}
        <div className="flex flex-wrap items-center gap-x-4 font-mono text-[12px] text-[var(--muted)]">
          <Link
            href={issuePath(story.date)}
            prefetch={false}
            aria-label={`Read the issue of ${story.date}`}
            className="inline-flex min-h-11 items-center text-[var(--link)] underline decoration-1 underline-offset-4"
          >
            read the issue
          </Link>
          {story.sourceUrl ? (
            <a
              href={story.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center hover:text-[var(--link)]"
            >
              src: {story.sourceName} ↗
            </a>
          ) : story.sourceName ? (
            <span className="inline-flex min-h-11 items-center">src: {story.sourceName}</span>
          ) : null}
        </div>
      </div>
    </li>
  );
}

/** A big trend lists hundreds of these, so they are plain tags styled by `.tpn-earlier`. */
function EarlierRow({ story }: { story: TaggedStory }) {
  return (
    <li>
      <time dateTime={story.date}>{story.date.slice(8)}</time>
      <a href={issuePath(story.date)}>{story.title}</a>
      {story.sourceUrl ? (
        <a href={story.sourceUrl} target="_blank" rel="noopener noreferrer">
          {story.sourceName} ↗
        </a>
      ) : (
        <span>{story.sourceName}</span>
      )}
    </li>
  );
}

function Months({ stories, earlier = false }: { stories: TaggedStory[]; earlier?: boolean }) {
  const Row = earlier ? EarlierRow : StoryRow;
  return byMonth(stories).map(([key, month]) => (
    <div key={key}>
      <h3 className="border-y border-[var(--border)] bg-[var(--surface-raised)] px-[18px] py-2 font-mono text-[12px] font-medium text-[var(--muted)] md:px-6">
        {month.label}
      </h3>
      <ol className={earlier ? "tpn-earlier" : undefined}>
        {month.stories.map((story) => (
          <Row key={story.id} story={story} />
        ))}
      </ol>
    </div>
  ));
}

/** Every story tagged to a trend, newest first, linked to its issue and source. */
export function CoverageTimeline({ stories }: { stories: TaggedStory[] }) {
  const recent = stories.slice(0, FULL_STORIES);
  const older = stories.slice(FULL_STORIES);
  return (
    <section aria-labelledby="coverage">
      <div className="mb-3.5 flex items-baseline justify-between gap-3">
        <h2 id="coverage" className="font-mono text-[14px] font-bold text-[var(--text-strong)]">coverage</h2>
        <span className="font-mono text-[length:var(--fs-label)] text-[var(--muted)]">newest first</span>
      </div>
      {stories.length === 0 ? (
        <p className="rounded-[3px] border border-dashed border-[var(--border-strong)] px-6 py-[22px] font-mono text-[length:var(--fs-label)] leading-[1.6] text-[var(--muted)]">
          no stories on this trend yet. it is on the radar.
        </p>
      ) : (
        <div className="overflow-hidden rounded-[3px] border border-[var(--border)] bg-[var(--surface)] [&>div:first-child>h3]:border-t-0">
          <Months stories={recent} />
          {older.length ? (
            <details className="tpn-row group">
              <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 border-t border-[var(--border)] px-[18px] py-4 font-mono text-[length:var(--fs-label)] text-[var(--text)] hover:text-[var(--accent)] md:px-6">
                <span>
                  {older.length} earlier {older.length === 1 ? "story" : "stories"}
                </span>
                <span aria-hidden="true" className="tpn-row__glyph text-[var(--muted)] transition-transform">+</span>
              </summary>
              <Months stories={older} earlier />
            </details>
          ) : null}
        </div>
      )}
    </section>
  );
}
