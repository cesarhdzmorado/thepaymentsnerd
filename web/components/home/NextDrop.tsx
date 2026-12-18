"use client";

import { useEffect, useState } from "react";

const DROP_HOUR_UTC = 8;
const DROP_MINUTE_UTC = 30;

/** Next weekday 08:30 UTC strictly after `from`. */
export function nextDropAfter(from: Date): Date {
  const drop = new Date(from);
  drop.setUTCHours(DROP_HOUR_UTC, DROP_MINUTE_UTC, 0, 0);
  if (drop <= from) drop.setUTCDate(drop.getUTCDate() + 1);
  while (drop.getUTCDay() === 0 || drop.getUTCDay() === 6) {
    drop.setUTCDate(drop.getUTCDate() + 1);
  }
  return drop;
}

export function formatCountdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const two = (n: number) => String(n).padStart(2, "0");
  if (s >= 86400) {
    return `${Math.floor(s / 86400)}d ${two(Math.floor((s % 86400) / 3600))}h ${two(Math.floor((s % 3600) / 60))}m`;
  }
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map(two).join(":");
}

/** "next issue" strip with a live countdown. Renders a neutral placeholder on
 *  the server (the page is cached), then counts on the client. */
export function NextDrop() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const drop = now ? nextDropAfter(now) : null;
  const day = drop
    ? drop
        .toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" })
        .toLowerCase()
    : "next weekday";

  return (
    <section className="mt-10 flex flex-wrap items-center justify-between gap-5 rounded-[3px] border border-dashed border-[var(--border-strong)] px-5 py-[22px] sm:mt-14 sm:px-[30px] sm:py-[26px]">
      <div>
        <p className="font-mono text-[length:var(--fs-label)] text-[var(--muted)]">
          <span className="text-[var(--accent)]">next issue</span> · {day} · 08:30 UTC
        </p>
        <p className="mt-1.5 font-mono text-[18px] font-bold tracking-[-0.02em] text-[var(--text-strong)]">
          Five stories. Zero filler.
        </p>
      </div>
      <p className="text-right font-mono text-[28px] font-bold tabular-nums tracking-[-0.04em] text-[var(--text-strong)] sm:text-[34px]">
        <span suppressHydrationWarning>{drop && now ? formatCountdown(drop.getTime() - now.getTime()) : "--:--:--"}</span>
        <span className="block text-[12px] font-normal tracking-normal text-[var(--muted)]">until the next drop</span>
      </p>
    </section>
  );
}
