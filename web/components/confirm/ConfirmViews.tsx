"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { track } from "@vercel/analytics";
import { Footer } from "@/components/Footer";
import { Button, LinkButton, buttonClasses } from "@/components/ui";

export const SITE_SHARE_URL = "https://www.thepaymentsnerd.co";
export const CONFIRM_SHARE_SOURCE = "confirm";

const TAP = "min-h-11 min-w-11";

export function ConfirmShell({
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
          <span>weekday mornings · 08:30 UTC</span>
        </div>
        <div className="py-[26px] sm:py-[34px]">{children}</div>
      </div>
      <Footer />
    </>
  );
}

function ConfirmPanel({ children }: { children: ReactNode }) {
  return (
    <section className="rounded-[3px] border border-[var(--border)] bg-[var(--surface)] p-[18px] sm:p-6">
      {children}
    </section>
  );
}

export function ConfirmLoading() {
  return (
    <ConfirmShell status="confirm">
      <ConfirmPanel>
        <p className="font-mono text-[length:var(--fs-label)] text-[var(--muted)]">loading…</p>
      </ConfirmPanel>
    </ConfirmShell>
  );
}

export function ConfirmInvalid() {
  return (
    <ConfirmShell status="confirm">
      <ConfirmPanel>
        <p className="label-mono">subscription</p>
        <h1 className="mt-3 font-mono text-[length:var(--fs-h1)] font-bold leading-[var(--lh-h1)] tracking-[var(--ls-h1)] text-[var(--text-strong)]">
          invalid link
        </h1>
        <p className="mt-3 max-w-[46ch] font-sans text-[length:var(--fs-body)] leading-[var(--lh-body)] text-[var(--text-soft)]">
          This confirmation link is invalid or has expired.
        </p>
        <Link href="/" className={`${buttonClasses({ variant: "primary" })} ${TAP} mt-6`}>
          go to homepage →
        </Link>
      </ConfirmPanel>
    </ConfirmShell>
  );
}

export function ConfirmError({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="mt-5 rounded-[3px] border border-[var(--error)] bg-[var(--surface)] px-4 py-3"
    >
      <p className="font-mono text-[13px] leading-[1.5] text-[var(--error)]">{message}</p>
    </div>
  );
}

export function ConfirmForm({
  loading,
  error,
  onConfirm,
}: {
  loading: boolean;
  error: string | null;
  onConfirm: () => void;
}) {
  return (
    <ConfirmShell status="confirm">
      <ConfirmPanel>
        <p className="label-mono">subscription</p>
        <h1 className="mt-3 font-mono text-[length:var(--fs-h1)] font-bold leading-[var(--lh-h1)] tracking-[var(--ls-h1)] text-[var(--text-strong)]">
          confirm your subscription
        </h1>
        <p className="mt-3 max-w-[52ch] font-sans text-[length:var(--fs-body)] leading-[var(--lh-body)] text-[var(--text-soft)]">
          One click and you&apos;ll get five critical payments insights in your inbox every weekday.
        </p>
        {error ? <ConfirmError message={error} /> : null}
        <Button
          type="button"
          onClick={onConfirm}
          disabled={loading}
          variant="primary"
          className={`${TAP} mt-6 w-full sm:w-auto`}
        >
          {loading ? "confirming…" : "confirm subscription →"}
        </Button>
        <p className="mt-5 font-mono text-[12px] leading-[1.5] text-[var(--muted)]">
          Didn&apos;t sign up? Ignore this page and you won&apos;t hear from us.
        </p>
      </ConfirmPanel>
    </ConfirmShell>
  );
}

function ConfirmShareBar() {
  const [copied, setCopied] = useState(false);
  const copyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
    };
  }, []);

  const copyLink = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(SITE_SHARE_URL);
      setCopied(true);
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
      copyTimeoutRef.current = setTimeout(() => setCopied(false), 2000);
      track("referral_share_clicked", { source: CONFIRM_SHARE_SOURCE, channel: "copy" });
    } catch {
      setCopied(false);
    }
  }, []);

  const xShareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent("Five critical payments insights. Zero noise. Daily.")}&url=${encodeURIComponent(SITE_SHARE_URL)}`;
  const linkedinShareUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(SITE_SHARE_URL)}`;

  return (
    <div className="mt-7 border-t border-[var(--border)] pt-5">
      <p className="label-mono">forward this</p>
      <p className="mt-2 font-sans text-[15px] leading-[1.6] text-[var(--text-soft)]">
        Send /thepaymentsnerd to a colleague who follows payments.
      </p>
      <p className="mt-3 break-all font-mono text-[12px] leading-[1.5] text-[var(--muted)]">
        {SITE_SHARE_URL}
      </p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Button type="button" variant="secondary" className={TAP} onClick={copyLink}>
          {copied ? "copied" : "copy link"}
        </Button>
        <LinkButton
          href={xShareUrl}
          target="_blank"
          rel="noopener noreferrer"
          variant="ghost"
          className={TAP}
          onClick={() => track("referral_share_clicked", { source: CONFIRM_SHARE_SOURCE, channel: "x" })}
        >
          Share on X
        </LinkButton>
        <LinkButton
          href={linkedinShareUrl}
          target="_blank"
          rel="noopener noreferrer"
          variant="ghost"
          className={TAP}
          onClick={() =>
            track("referral_share_clicked", { source: CONFIRM_SHARE_SOURCE, channel: "linkedin" })
          }
        >
          Share on LinkedIn
        </LinkButton>
      </div>
    </div>
  );
}

export function ConfirmActivated() {
  return (
    <ConfirmShell status="confirmed">
      <ConfirmPanel>
        <p className="label-mono label-mono--accent">confirmed</p>
        <h1 className="mt-3 font-mono text-[length:var(--fs-h1)] font-bold leading-[var(--lh-h1)] tracking-[var(--ls-h1)] text-[var(--text-strong)]">
          you&apos;re in
        </h1>
        <p className="mt-3 max-w-[52ch] font-sans text-[length:var(--fs-body)] leading-[var(--lh-body)] text-[var(--text-soft)]">
          Your subscription is active. The next issue lands weekday mornings at 08:30 UTC.
        </p>
        <p className="mt-4 font-mono text-[13px] leading-[1.5] text-[var(--muted)]">
          next send · weekday mornings · 08:30 UTC
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Link href="/" className={`${buttonClasses({ variant: "primary" })} ${TAP}`}>
            read today&apos;s issue →
          </Link>
          <Link href="/trends" className={`${buttonClasses({ variant: "secondary" })} ${TAP}`}>
            explore trends →
          </Link>
        </div>
        <ConfirmShareBar />
      </ConfirmPanel>
    </ConfirmShell>
  );
}
