import type { ReactNode } from "react";
import { ensureHttps } from "@/lib/publicationNames";

export interface Source {
  name: string;
  url: string;
}

export interface NewsItem {
  title: string;
  body: string;
  source: Source;
}

export interface Curiosity {
  text: string;
  source?: Source;
}

export interface WhatsHotItem {
  flag: string;
  type: "fundraising" | "product" | "M&A" | "expansion";
  company: string;
  description: string;
  source_url?: string;
}

export interface NewsletterContent {
  news: NewsItem[];
  perspective?: string;
  curiosity: Curiosity;
  whats_hot?: WhatsHotItem[];
}

export interface Newsletter {
  publication_date: string;
  content: NewsletterContent;
}

export function editionStatusDate(iso: string) {
  return new Date(`${iso}T00:00:00`)
    .toLocaleDateString("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    })
    .replace(/,/g, "")
    .toLowerCase();
}

export function editionTitleDate(iso: string) {
  return new Date(`${iso}T00:00:00`)
    .toLocaleDateString("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    })
    .replace(/,/g, "")
    .toLowerCase();
}

export function nextIssueWeekday(iso: string) {
  const date = new Date(`${iso}T00:00:00`);
  date.setDate(date.getDate() + 1);
  if (date.getDay() === 6) date.setDate(date.getDate() + 2);
  if (date.getDay() === 0) date.setDate(date.getDate() + 1);
  return date.toLocaleDateString("en-GB", { weekday: "long" }).toLowerCase();
}

function pad(index: number) {
  return String(index).padStart(2, "0");
}

function PanelMeta({
  index,
  total,
  sourceName,
  sourceUrl,
  lead = false,
}: {
  index: number;
  total: number;
  sourceName: string;
  sourceUrl: string;
  lead?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-3.5 py-2.5 font-mono text-[12px] leading-snug text-[var(--muted)] sm:px-[18px]">
      <span>
        <em className="not-italic text-[var(--accent)]">story</em> {pad(index)}/{pad(total)}
        {lead ? " · lead" : ""}
      </span>
      <a
        href={ensureHttps(sourceUrl)}
        target="_blank"
        rel="noopener noreferrer"
        className="shrink-0 text-right hover:text-[var(--link)]"
      >
        src: {sourceName} ↗
      </a>
    </div>
  );
}

export function EditionStatus({
  label,
  storyCount,
  issueCount,
}: {
  label: string;
  storyCount: number;
  issueCount?: number | null;
}) {
  return (
    <div className="flex flex-wrap gap-x-[22px] gap-y-1.5 border-b border-dashed border-[var(--border)] py-3.5 font-mono text-[12px] leading-normal text-[var(--muted)]">
      <span>
        <b className="font-medium text-[var(--accent)]">●</b> {label}
      </span>
      <span>
        {storyCount} {storyCount === 1 ? "story" : "stories"}
      </span>
      <span>sources linked</span>
      {typeof issueCount === "number" ? <span>{issueCount} issues</span> : null}
    </div>
  );
}

export function LeadPanel({
  story,
  total,
}: {
  story: NewsItem;
  total: number;
}) {
  return (
    <article className="rounded-[3px] border border-[var(--border)] bg-[var(--surface)]">
      <PanelMeta
        index={1}
        total={total}
        sourceName={story.source.name}
        sourceUrl={story.source.url}
        lead
      />
      <div className="px-[18px] py-5 sm:px-6 sm:py-[26px]">
        <h1 className="font-mono text-[length:var(--fs-h1)] font-bold leading-[var(--lh-h1)] tracking-[var(--ls-h1)] text-[var(--text-strong)]">
          {story.title}
        </h1>
        <p className="mt-4 font-sans text-[length:var(--fs-body)] leading-[var(--lh-body)] text-[var(--text-soft)]">
          {story.body}
        </p>
        <a
          href={ensureHttps(story.source.url)}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 inline-block font-mono text-[length:var(--fs-label)] font-medium leading-none text-[var(--link)] underline decoration-1 underline-offset-4"
        >
          read the source ↗
        </a>
      </div>
    </article>
  );
}

export function SubscribePanel({
  proof,
  children,
}: {
  proof?: string;
  children: ReactNode;
}) {
  return (
    <section id="subscribe" className="scroll-mt-24 rounded-[3px] border border-[var(--border)] bg-[var(--surface)]">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-3.5 py-2.5 font-mono text-[12px] text-[var(--muted)] sm:px-[18px]">
        <span>
          <em className="not-italic text-[var(--accent)]">subscribe</em> · free
        </span>
        <span>weekday mornings</span>
      </div>
      <div className="px-[18px] py-5 sm:px-6 sm:py-[26px]">
        <h2 className="font-mono text-[20px] font-bold leading-[1.25] tracking-[-0.03em] text-[var(--text-strong)]">
          Five critical payments insights. Zero noise. Daily.
        </h2>
        <p className="mb-[18px] mt-2.5 font-sans text-[15px] leading-[1.6] text-[var(--text-soft)]">
          The 5-minute briefing for payments professionals who need to know what happened, what it means, and what to do about it, before their 9am.
        </p>
        {children}
        {proof ? (
          <p className="mt-3 font-mono text-[12px] leading-[1.5] text-[var(--muted)]">{proof}</p>
        ) : null}
      </div>
    </section>
  );
}

function StoryPanel({
  story,
  index,
  total,
}: {
  story: NewsItem;
  index: number;
  total: number;
}) {
  return (
    <article className="rounded-[3px] border border-[var(--border)] bg-[var(--surface)]">
      <PanelMeta
        index={index}
        total={total}
        sourceName={story.source.name}
        sourceUrl={story.source.url}
      />
      <div className="px-[18px] py-5 sm:px-6 sm:py-[26px]">
        <h2 className="mb-2.5 mt-2 font-mono text-[length:var(--fs-h2)] font-semibold leading-[var(--lh-h2)] tracking-[var(--ls-h2)] text-[var(--text-strong)]">
          {story.title}
        </h2>
        <p className="font-sans text-[15px] leading-[1.6] text-[var(--text-soft)]">{story.body}</p>
      </div>
    </article>
  );
}

function StoryRow({
  story,
  index,
}: {
  story: NewsItem;
  index: number;
}) {
  return (
    <div className="grid grid-cols-[34px_1fr] gap-1.5 border-b border-[var(--border)] px-5 py-[18px] last:border-b-0">
      <div className="font-mono text-[length:var(--fs-label)] font-medium text-[var(--accent)]">
        {pad(index)}
      </div>
      <div>
        <h2 className="mb-2 font-mono text-[17px] font-semibold leading-[1.35] tracking-[-0.02em] text-[var(--text-strong)]">
          {story.title}
        </h2>
        <a
          href={ensureHttps(story.source.url)}
          target="_blank"
          rel="noopener noreferrer"
          className="font-mono text-[12px] leading-snug text-[var(--muted)] hover:text-[var(--link)]"
        >
          src: {story.source.name} ↗
        </a>
      </div>
    </div>
  );
}

export function AlsoWorthKnowing({
  stories,
  total,
}: {
  stories: NewsItem[];
  total: number;
}) {
  if (stories.length === 0) return null;
  const start = total - stories.length + 1;
  const end = total;

  return (
    <section className="mt-[30px] sm:mt-11">
      <div className="mb-3 flex items-baseline justify-between gap-4 font-mono text-[length:var(--fs-label)] font-medium text-[var(--muted)] sm:mb-4">
        <span className="text-[var(--text)]">also worth knowing</span>
        <span>
          <span className="sm:hidden">
            {pad(start)}–{pad(end)}
          </span>
          <span className="hidden sm:inline">
            {stories.length} more · {pad(start)}–{pad(end)}
          </span>
        </span>
      </div>
      <div className="rounded-[3px] border border-[var(--border)] bg-[var(--surface)] sm:hidden">
        {stories.map((story, index) => (
          <StoryRow key={story.title} story={story} index={start + index} />
        ))}
      </div>
      <div className="hidden gap-6 sm:grid sm:grid-cols-2">
        {stories.map((story, index) => (
          <StoryPanel key={story.title} story={story} index={start + index} total={total} />
        ))}
      </div>
    </section>
  );
}

export function StoryList({
  stories,
  total,
}: {
  stories: NewsItem[];
  total: number;
}) {
  if (stories.length === 0) return null;
  const start = total - stories.length + 1;
  const end = total;

  return (
    <section className="mt-[30px] sm:mt-11">
      <div className="mb-3 flex items-baseline justify-between gap-4 font-mono text-[length:var(--fs-label)] font-medium text-[var(--muted)] sm:mb-4">
        <span className="text-[var(--text)]">also worth knowing</span>
        <span>
          {pad(start)}–{pad(end)}
        </span>
      </div>
      <div className="rounded-[3px] border border-[var(--border)] bg-[var(--surface)]">
        {stories.map((story, index) => (
          <StoryRow key={story.title} story={story} index={start + index} />
        ))}
      </div>
    </section>
  );
}

export function TomorrowNote({ weekday }: { weekday: string }) {
  return (
    <p className="mt-11 rounded-[3px] border border-dashed border-[var(--border-strong)] px-6 py-[22px] font-mono text-[length:var(--fs-label)] leading-[1.6] text-[var(--muted)]">
      <b className="font-bold text-[var(--text-strong)]">tomorrow’s issue drops {weekday}.</b>{" "}
      morning drop. be three steps ahead.
      <br />
      one email. five stories. zero filler.
    </p>
  );
}
