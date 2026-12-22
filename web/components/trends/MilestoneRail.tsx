import {
  milestoneCountdown,
  milestoneDateLabel,
  milestoneStatus,
  splitMilestones,
  type TrendMilestone,
} from "@/lib/trends";

function MilestoneItem({ milestone, now, past, next }: { milestone: TrendMilestone; now: Date; past: boolean; next: boolean }) {
  const status = milestoneStatus(milestone);
  const meta = [milestone.region, past ? null : status].filter(Boolean).join(" · ");
  return (
    <li className="relative border-l border-[var(--border-strong)] pb-6 pl-5 last:pb-0">
      <span
        aria-hidden="true"
        className={`absolute -left-[5px] top-[5px] h-[9px] w-[9px] rounded-full border ${
          next
            ? "border-[var(--accent)] bg-[var(--accent)]"
            : past
              ? "border-[var(--border-strong)] bg-[var(--border-strong)]"
              : "border-[var(--border-input)] bg-[var(--surface)]"
        }`}
      />
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 font-mono text-[12px] leading-[1.6] text-[var(--muted)]">
        <time dateTime={milestone.date} className="text-[length:var(--fs-label)] font-medium text-[var(--text)]">
          {milestoneDateLabel(milestone)}
        </time>
        <span className={next ? "text-[var(--accent)]" : undefined}>{milestoneCountdown(milestone, now)}</span>
      </div>
      <p className="mt-1 font-sans text-[15px] leading-[1.5] text-[var(--text-soft)]">{milestone.event}</p>
      <div className="flex flex-wrap items-center gap-x-3 font-mono text-[12px] text-[var(--muted)]">
        {meta ? <span className="lowercase">{meta}</span> : null}
        {milestone.sourceUrl ? (
          <a
            href={milestone.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Source for: ${milestone.event}`}
            className="inline-flex min-h-11 items-center hover:text-[var(--link)] sm:min-h-8"
          >
            source ↗
          </a>
        ) : null}
      </div>
    </li>
  );
}

/** Dated events for one trend, oldest to furthest away, with the next one marked. */
export function MilestoneRail({ milestones, now }: { milestones: TrendMilestone[]; now: Date }) {
  const { past, upcoming } = splitMilestones(milestones, now);
  return (
    <section aria-labelledby="milestones" className="rounded-[3px] border border-[var(--border)] bg-[var(--surface)]">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-[18px] py-2.5 font-mono text-[12px] text-[var(--muted)]">
        <h2 id="milestones" className="scroll-mt-24 font-medium text-[var(--text)]">milestones</h2>
        <span>
          {upcoming.length} ahead{past.length ? ` · ${past.length} passed` : ""}
        </span>
      </div>
      {milestones.length === 0 ? (
        <p className="px-[18px] py-5 font-sans text-[15px] leading-[1.6] text-[var(--text-soft)]">
          No dated milestones on the calendar for this trend yet.
        </p>
      ) : (
        <ol className="px-6 py-5">
          {past.map((milestone) => (
            <MilestoneItem key={`${milestone.date}-${milestone.event}`} milestone={milestone} now={now} past next={false} />
          ))}
          {upcoming.map((milestone, index) => (
            <MilestoneItem key={`${milestone.date}-${milestone.event}`} milestone={milestone} now={now} past={false} next={index === 0} />
          ))}
        </ol>
      )}
    </section>
  );
}
