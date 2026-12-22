import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { CommandPalette } from "@/components/home/CommandPalette";
import { ShareStudio } from "@/components/share/ShareStudio";
import { loadStudio } from "@/lib/shareData";
import { initialSelection, requestedIssueDate } from "@/lib/shareStudio";

const TITLE = "Share card studio | /thepaymentsnerd";
const DESCRIPTION = "Turn any story, issue, trend or payments fact from /thepaymentsnerd into an image and a post for X.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  // Search engines should send people to the issue or the dossier, not to a view of its card.
  robots: { index: false, follow: true },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/share", siteName: "/thepaymentsnerd", type: "website" },
};

type SharePageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function SharePage({ searchParams }: SharePageProps) {
  const params = await searchParams;
  const { issues, trends } = await loadStudio(requestedIssueDate(params));
  const initial = initialSelection(params, issues, trends);

  return (
    <>
      <div className="mx-auto w-full max-w-[1180px] px-[18px] sm:px-10">
        <div className="flex flex-wrap items-center gap-x-[22px] gap-y-1.5 border-b border-dashed border-[var(--border)] py-3.5 font-mono text-[12px] leading-normal text-[var(--muted)]">
          <span>
            <b className="font-medium text-[var(--accent)]">●</b> share studio
          </span>
          <span>png + post</span>
          <CommandPalette commands={[]} showOnTouch />
        </div>
        <header className="py-[26px] sm:py-[34px]">
          <h1 className="font-mono text-[length:var(--fs-display)] font-bold leading-[var(--lh-display)] tracking-[var(--ls-display)] text-[var(--text-strong)]">
            share cards
          </h1>
          <p className="mt-4 max-w-[62ch] font-sans text-[length:var(--fs-dek)] leading-[var(--lh-dek)] text-[var(--text-soft)]">
            Any story, issue, trend or fact as an image, with the post to go with it.
          </p>
        </header>
        {issues.length || trends.length ? (
          // A new link to the studio starts it again on that card.
          <ShareStudio key={JSON.stringify(initial)} issues={issues} trends={trends} initial={initial} />
        ) : (
          <p className="rounded-[3px] border border-dashed border-[var(--border-strong)] px-6 py-[22px] font-mono text-[length:var(--fs-label)] text-[var(--muted)]">
            nothing to draw right now. read the{" "}
            <Link href="/" className="text-[var(--link)] underline underline-offset-4">latest issue</Link> in the meantime.
          </p>
        )}
      </div>
      <Footer />
    </>
  );
}
