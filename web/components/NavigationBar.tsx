import Link from "next/link";
import { Logo } from "@/components/Logo";

const NAV_LINK =
  "hidden font-mono text-[15px] font-medium text-[var(--muted)] hover:text-[var(--text)] md:inline md:text-[14px]";

export function NavigationBar() {
  return (
    <nav
      className="sticky top-0 z-50 border-b border-[var(--border)] bg-[var(--bg)]"
      aria-label="Site"
    >
      <div className="mx-auto flex h-[60px] max-w-[1180px] items-center justify-between gap-4 px-[18px] sm:h-[68px] sm:px-10">
        <Link href="/" aria-label="The Payments Nerd, home" className="min-w-0">
          <Logo className="w-[176px] lg:w-[236px]" />
        </Link>
        <div className="flex shrink-0 items-center gap-4 lg:gap-7">
          <Link href="/trends" className={NAV_LINK}>
            trends
          </Link>
          <Link href="/archive" className={NAV_LINK}>
            archive
          </Link>
          <Link href="/methodology" className={NAV_LINK}>
            method
          </Link>
          <Link href="/about" className={NAV_LINK}>
            about
          </Link>
          <Link
            href="/#subscribe"
            className="inline-flex min-h-11 items-center whitespace-nowrap rounded-[3px] bg-[var(--accent)] px-3.5 py-3 font-mono text-[15px] font-bold leading-none text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] sm:min-h-0 sm:px-4 sm:text-[14px]"
          >
            subscribe →
          </Link>
        </div>
      </div>
    </nav>
  );
}
