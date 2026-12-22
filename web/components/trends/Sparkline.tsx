const BAR = 5;
const GAP = 2;
const HEIGHT = 32;
/** The weeks drawn in the accent: roughly the "last 30 days" beside the chart. */
const RECENT_WEEKS = 4;

/**
 * Stories per week as thin bars, oldest first, scaled to the trend's own peak.
 * The peak is printed by the caller because scales differ between trends.
 */
export function Sparkline({ weekly, label, className = "" }: { weekly: number[]; label: string; className?: string }) {
  const width = weekly.length * (BAR + GAP) - GAP;
  const peak = Math.max(...weekly, 1);
  const total = weekly.reduce((sum, count) => sum + count, 0);

  return (
    <svg
      role="img"
      aria-label={`${label}: ${total} ${total === 1 ? "story" : "stories"} in the last ${weekly.length} weeks, at most ${Math.max(...weekly, 0)} in one week.`}
      viewBox={`0 0 ${width} ${HEIGHT}`}
      width={width}
      height={HEIGHT}
      className={`max-w-full ${className}`}
    >
      {weekly.map((count, index) => {
        const height = count ? Math.max(3, (count / peak) * HEIGHT) : 1;
        const age = weekly.length - 1 - index;
        const fill = count === 0 ? "var(--border-strong)" : age < RECENT_WEEKS ? "var(--accent)" : "var(--border-input)";
        return (
          <g key={index}>
            <rect x={index * (BAR + GAP)} y={HEIGHT - height} width={BAR} height={height} rx={count ? 1 : 0} fill={fill} />
            {/* Full-height hover target; the bar alone is too small to point at. */}
            <rect x={index * (BAR + GAP) - GAP / 2} y={0} width={BAR + GAP} height={HEIGHT} fill="transparent">
              <title>{`${count} ${count === 1 ? "story" : "stories"}, ${age === 0 ? "last 7 days" : `${age} ${age === 1 ? "week" : "weeks"} ago`}`}</title>
            </rect>
          </g>
        );
      })}
    </svg>
  );
}
