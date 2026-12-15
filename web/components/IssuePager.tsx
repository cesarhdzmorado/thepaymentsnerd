"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

function shortDate(iso: string) {
  return new Date(`${iso}T00:00:00`)
    .toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })
    .replace(/,/g, "")
    .toLowerCase();
}

const ghost =
  "inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-[3px] border border-[var(--border-strong)] bg-transparent px-3 py-2.5 font-mono text-[13px] font-medium leading-none text-[var(--text)] hover:border-[var(--accent)] hover:text-[var(--accent)]";

export function IssuePager({
  prevDate,
  latestDate,
  currentDate,
}: {
  prevDate: string | null;
  latestDate: string | null;
  currentDate: string;
}) {
  const router = useRouter();
  const onLatest = !latestDate || latestDate === currentDate;

  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (event.key === "ArrowLeft" && prevDate) {
        router.push(`/issues/${prevDate}`);
      } else if (event.key === "ArrowRight" && latestDate && !onLatest) {
        router.push(`/issues/${latestDate}`);
      }
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [latestDate, onLatest, prevDate, router]);

  return (
    <div className="mt-[18px] flex flex-nowrap items-center gap-2.5">
      {prevDate ? (
        <Link href={`/issues/${prevDate}`} className={ghost} aria-label={`Previous issue, ${shortDate(prevDate)}`}>
          ← {shortDate(prevDate)}
        </Link>
      ) : null}
      {onLatest ? (
        <span className={`${ghost} pointer-events-none opacity-45`} aria-disabled="true">
          latest
        </span>
      ) : (
        <Link href={`/issues/${latestDate}`} className={ghost}>
          latest
        </Link>
      )}
    </div>
  );
}
