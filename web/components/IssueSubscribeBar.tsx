import { Suspense } from "react";
import { SubscribeForm } from "@/components/SubscribeForm";

export function IssueSubscribeBar({
  heading,
  source,
  idPrefix,
}: {
  heading: string;
  source: string;
  idPrefix: string;
}) {
  return (
    <div className="mt-9 flex flex-col gap-4 rounded-[3px] border border-[var(--border)] bg-[var(--surface)] p-[18px] sm:flex-row sm:items-center sm:justify-between sm:px-[22px]">
      <div className="min-w-0">
        <div className="font-mono text-[16px] font-bold leading-snug text-[var(--text-strong)]">
          {heading}
        </div>
        <p className="mt-1.5 font-mono text-[12px] leading-normal text-[var(--muted)]">
          free · weekday mornings
        </p>
      </div>
      <div className="w-full sm:max-w-[420px] sm:flex-1">
        <Suspense fallback={null}>
          <SubscribeForm source={source} idPrefix={idPrefix} variant="bar" />
        </Suspense>
      </div>
    </div>
  );
}
