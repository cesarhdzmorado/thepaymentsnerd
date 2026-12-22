import Link from "next/link";
import { shareStudioPath, type ShareTarget } from "@/lib/shareCopy";

/** The quiet way from a story, a fact or a dossier to its card in the studio. */
export function ShareCardLink({ target, subject }: { target: ShareTarget; subject: string }) {
  return (
    <Link
      href={shareStudioPath(target)}
      prefetch={false}
      aria-label={`share card for ${subject}`}
      className="inline-flex min-h-11 items-center whitespace-nowrap rounded-[3px] font-mono text-[12px] leading-none text-[var(--muted)] hover:text-[var(--link)]"
    >
      share card ↗
    </Link>
  );
}
