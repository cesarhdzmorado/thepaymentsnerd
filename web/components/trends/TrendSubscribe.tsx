import { Suspense } from "react";
import { SubscribeForm } from "@/components/SubscribeForm";

/** The issue page's subscribe bar, with a heading for the page it sits on. */
export function TrendSubscribe({ heading, source }: { heading: string; source: string }) {
  return (
    <section
      aria-label="Subscribe"
      className="flex flex-col gap-4 rounded-[3px] border border-[var(--border)] bg-[var(--surface)] p-[18px] lg:flex-row lg:items-center lg:justify-between sm:px-[22px]"
    >
      <div className="min-w-0">
        <h2 className="font-mono text-[16px] font-bold leading-snug text-[var(--text-strong)]">{heading}</h2>
        <p className="mt-1.5 font-mono text-[12px] leading-normal text-[var(--muted)]">
          five payments stories · weekday mornings · free
        </p>
      </div>
      {/* Reserve the form's height so it does not push the page when it hydrates. */}
      <div className="min-h-[115px] w-full sm:min-h-[52px] lg:max-w-[460px] lg:flex-1">
        <Suspense fallback={null}>
          <SubscribeForm source={source} idPrefix="trend-subscribe" variant="bar" />
        </Suspense>
      </div>
    </section>
  );
}
