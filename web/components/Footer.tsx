import Link from "next/link";
import { Logo } from "@/components/Logo";

interface FooterLink {
  name: string;
  href: string;
}

const READ_LINKS: FooterLink[] = [
  { name: "latest issue", href: "/" },
  { name: "trends", href: "/trends" },
  { name: "archive", href: "/archive" },
  { name: "share", href: "/share" },
  { name: "subscribe", href: "/#subscribe" },
];

const COMPANY_LINKS: FooterLink[] = [
  { name: "about", href: "/about" },
  { name: "the system", href: "/system" },
  {
    name: "advertise",
    href: "mailto:cesar@thepaymentsnerd.co?subject=Sponsorship%20Inquiry%20%E2%80%94%20The%20Payments%20Nerd",
  },
];

const LEGAL_LINKS: FooterLink[] = [
  { name: "privacy", href: "/privacy" },
  { name: "terms", href: "/legal" },
  { name: "cookies", href: "/cookies" },
];

function FooterColumn({ heading, links }: { heading: string; links: FooterLink[] }) {
  return (
    <div>
      <h4 className="mb-1.5 font-mono text-[12px] font-medium leading-snug text-[var(--text)]">
        {heading}
      </h4>
      <ul>
        {links.map((link) => (
          <li key={link.name}>
            <Link href={link.href} className="inline-flex min-h-11 items-center hover:text-[var(--text)]">
              {link.name}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="relative mt-14 w-full border-t border-[var(--border)]">
      <div className="mx-auto grid max-w-[1180px] grid-cols-2 gap-7 px-[18px] py-8 font-mono text-[length:var(--fs-label)] leading-[2] text-[var(--muted)] sm:px-10 sm:py-[34px] md:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div className="col-span-2 md:col-span-1">
          <Logo className="w-[190px]" />
          <p className="mt-3 max-w-[300px] font-sans text-[14px] leading-[1.6]">
            Five critical payments insights. Zero noise. Daily. Made for the payments community.
          </p>
        </div>
        <FooterColumn heading="read" links={READ_LINKS} />
        <FooterColumn heading="company" links={COMPANY_LINKS} />
        <FooterColumn heading="legal" links={LEGAL_LINKS} />
      </div>
      <div className="mx-auto max-w-[1180px] px-[18px] pb-12 font-mono text-[12px] leading-snug text-[var(--muted)] sm:px-10">
        © {new Date().getFullYear()} thepaymentsnerd
      </div>
    </footer>
  );
}
