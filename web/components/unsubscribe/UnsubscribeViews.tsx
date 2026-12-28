"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Button, buttonClasses } from "@/components/ui";

const TAP = "min-h-11 min-w-11";

export const UNSUBSCRIBE_REASONS = [
  { value: "too_frequent", label: "Emails are too frequent" },
  { value: "not_relevant", label: "Content isn't relevant to me" },
  { value: "too_long", label: "Emails are too long" },
  { value: "quality", label: "Quality doesn't meet my expectations" },
  { value: "other", label: "Other reason" },
] as const;

export function UnsubscribeShell({
  status,
  children,
}: {
  status: string;
  children: ReactNode;
}) {
  return (
    <>
      <div className="mx-auto w-full max-w-[720px] px-[18px] sm:px-10">
        <div className="flex flex-wrap items-center gap-x-[22px] gap-y-1.5 border-b border-dashed border-[var(--border)] py-3.5 font-mono text-[12px] leading-normal text-[var(--muted)]">
          <span>
            <b className="font-medium text-[var(--accent)]">●</b> {status}
          </span>
          <span>one click · no questions required</span>
        </div>
        <div className="py-[26px] sm:py-[34px]">{children}</div>
      </div>
      <Footer />
    </>
  );
}

function UnsubscribePanel({ children }: { children: ReactNode }) {
  return (
    <section className="rounded-[3px] border border-[var(--border)] bg-[var(--surface)] p-[18px] sm:p-6">
      {children}
    </section>
  );
}

export function UnsubscribeLoading() {
  return (
    <UnsubscribeShell status="unsubscribe">
      <UnsubscribePanel>
        <p className="font-mono text-[length:var(--fs-label)] text-[var(--muted)]">loading…</p>
      </UnsubscribePanel>
    </UnsubscribeShell>
  );
}

export function UnsubscribeInvalid() {
  return (
    <UnsubscribeShell status="unsubscribe">
      <UnsubscribePanel>
        <p className="label-mono">subscription</p>
        <h1 className="mt-3 font-mono text-[length:var(--fs-h1)] font-bold leading-[var(--lh-h1)] tracking-[var(--ls-h1)] text-[var(--text-strong)]">
          invalid link
        </h1>
        <p className="mt-3 max-w-[46ch] font-sans text-[length:var(--fs-body)] leading-[var(--lh-body)] text-[var(--text-soft)]">
          This unsubscribe link is invalid or has expired.
        </p>
        <Link href="/" className={`${buttonClasses({ variant: "primary" })} ${TAP} mt-6`}>
          go to homepage →
        </Link>
      </UnsubscribePanel>
    </UnsubscribeShell>
  );
}

export function UnsubscribeSuccess() {
  return (
    <UnsubscribeShell status="unsubscribed">
      <UnsubscribePanel>
        <p className="label-mono label-mono--accent">unsubscribed</p>
        <h1 className="mt-3 font-mono text-[length:var(--fs-h1)] font-bold leading-[var(--lh-h1)] tracking-[var(--ls-h1)] text-[var(--text-strong)]">
          you&apos;ve been unsubscribed
        </h1>
        <p className="mt-3 max-w-[52ch] font-sans text-[length:var(--fs-body)] leading-[var(--lh-body)] text-[var(--text-soft)]">
          You will no longer receive emails from The Payments Nerd.
        </p>
        <p className="mt-3 font-sans text-[15px] leading-[1.6] text-[var(--muted)]">
          Changed your mind? You can always resubscribe at our homepage.
        </p>
        <Link href="/" className={`${buttonClasses({ variant: "primary" })} ${TAP} mt-6`}>
          go to homepage →
        </Link>
      </UnsubscribePanel>
    </UnsubscribeShell>
  );
}

export function UnsubscribeError({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="mb-5 rounded-[3px] border border-[var(--error)] bg-[var(--surface)] px-4 py-3"
    >
      <p className="font-mono text-[13px] leading-[1.5] text-[var(--error)]">{message}</p>
    </div>
  );
}

export function UnsubscribeForm({
  loading,
  error,
  reason,
  feedback,
  onReason,
  onFeedback,
  onUnsubscribe,
}: {
  loading: boolean;
  error: string | null;
  reason: string;
  feedback: string;
  onReason: (value: string) => void;
  onFeedback: (value: string) => void;
  onUnsubscribe: () => void;
}) {
  return (
    <UnsubscribeShell status="unsubscribe">
      <UnsubscribePanel>
        <p className="label-mono">subscription</p>
        <h1 className="mt-3 font-mono text-[length:var(--fs-h1)] font-bold leading-[var(--lh-h1)] tracking-[var(--ls-h1)] text-[var(--text-strong)]">
          unsubscribe from /thepaymentsnerd?
        </h1>
        <p className="mt-3 max-w-[52ch] font-sans text-[length:var(--fs-body)] leading-[var(--lh-body)] text-[var(--text-soft)]">
          We&apos;re sorry to see you go. You will no longer receive our daily payments insights.
        </p>

        {error ? <div className="mt-5"><UnsubscribeError message={error} /></div> : null}

        <fieldset className="mt-6">
          <legend className="label-mono mb-3">help us improve (optional)</legend>
          <div className="flex flex-col gap-2">
            {UNSUBSCRIBE_REASONS.map((item) => {
              const selected = reason === item.value;
              return (
                <label
                  key={item.value}
                  className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-[3px] border px-3 py-2 ${
                    selected
                      ? "border-[var(--accent)] bg-[var(--surface-raised)]"
                      : "border-[var(--border)] bg-[var(--surface)]"
                  }`}
                >
                  <input
                    type="radio"
                    name="reason"
                    value={item.value}
                    checked={selected}
                    onChange={(event) => onReason(event.target.value)}
                    className="h-4 w-4 shrink-0 accent-[var(--accent)]"
                  />
                  <span className="font-sans text-[15px] leading-[1.4] text-[var(--text)]">{item.label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="mt-5">
          <label htmlFor="feedback" className="label-mono mb-2 block">
            any additional thoughts? (optional)
          </label>
          <textarea
            id="feedback"
            value={feedback}
            onChange={(event) => onFeedback(event.target.value)}
            rows={3}
            className="min-h-11 w-full rounded-[3px] border border-[var(--border-input)] bg-[var(--bg)] px-3.5 py-3 font-mono text-[16px] leading-[1.5] text-[var(--text)] placeholder:text-[var(--muted)] outline-none focus:border-[var(--focus)]"
            placeholder="Tell us what we could do better..."
          />
        </div>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <Button
            type="button"
            onClick={onUnsubscribe}
            disabled={loading}
            variant="danger"
            className={`${TAP} w-full sm:w-auto`}
          >
            {loading ? "processing…" : "confirm unsubscribe"}
          </Button>
          <Link href="/" className={`${buttonClasses({ variant: "secondary" })} ${TAP} w-full sm:w-auto`}>
            keep subscription
          </Link>
        </div>

        <p className="mt-5 font-mono text-[12px] leading-[1.5] text-[var(--muted)]">
          If you&apos;re having trouble, please contact us at{" "}
          <a href="mailto:cesar@thepaymentsnerd.co" className="text-[var(--link)] underline underline-offset-[3px] hover:text-[var(--link-hover)]">
            cesar@thepaymentsnerd.co
          </a>
        </p>
      </UnsubscribePanel>
    </UnsubscribeShell>
  );
}
