"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

const INTERVAL_MS = 2400;

/** Grid of deal cards; the "ping" moves from card to card every 2.4s. */
export function DealsTicker({ count, children }: { count: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const grid = ref.current;
    if (!grid) return;
    const cards = Array.from(grid.querySelectorAll<HTMLElement>("[data-deal]"));
    if (cards.length === 0) return;

    let index = 0;
    const ping = () => {
      cards.forEach((card) => card.removeAttribute("data-on"));
      const card = cards[index % cards.length];
      void card.offsetWidth; // restart the ring animation
      card.setAttribute("data-on", "");
      index += 1;
    };
    ping();

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || cards.length < 2) return;
    const timer = window.setInterval(ping, INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [count]);

  return (
    <div
      ref={ref}
      style={
        {
          "--deal-cols-sm": Math.min(Math.max(count, 1), 2),
          "--deal-cols": Math.min(Math.max(count, 1), 4),
        } as CSSProperties
      }
      className="grid overflow-hidden rounded-[3px] border border-[var(--border)] bg-[var(--surface)] sm:grid-cols-[repeat(var(--deal-cols-sm),minmax(0,1fr))] lg:grid-cols-[repeat(var(--deal-cols),minmax(0,1fr))]"
    >
      {children}
    </div>
  );
}
