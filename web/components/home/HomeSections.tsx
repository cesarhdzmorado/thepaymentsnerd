import type { ReactNode } from "react";
import { parseCuriosityFact } from "@/lib/curiosityFact";
import { perspectiveLead } from "@/lib/perspective";
import { dealAmount, dealRegions, flagToCode } from "@/lib/deals";
import { stripInternalNotes } from "@/lib/internalNotes";
import { ensureHttps } from "@/lib/publicationNames";
import type { StoryTrend } from "@/lib/trends";
import { ShareCardLink } from "@/components/share/ShareCardLink";
import { TrendPills } from "@/components/trends/TrendPills";
import { DealsTicker } from "./DealsTicker";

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

function cleanStory(story: NewsItem): NewsItem {
  return {
    ...story,
    title: stripInternalNotes(story.title),
    body: stripInternalNotes(story.body),
  };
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
        className="inline-flex shrink-0 items-center py-3 text-right hover:text-[var(--link)]"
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
  children,
}: {
  label: string;
  storyCount: number;
  issueCount?: number | null;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-[22px] gap-y-1.5 border-b border-dashed border-[var(--border)] py-3.5 font-mono text-[12px] leading-normal text-[var(--muted)]">
      <span>
        <b className="font-medium text-[var(--accent)]">●</b> {label}
      </span>
      <span>
        {storyCount} {storyCount === 1 ? "story" : "stories"}
      </span>
      <span>sources linked</span>
      {typeof issueCount === "number" ? <span>{issueCount} issues</span> : null}
      {children}
    </div>
  );
}

export function LeadPanel({
  story,
  total,
  id,
  trends,
  issueDate,
}: {
  story: NewsItem;
  total: number;
  id?: string;
  trends?: StoryTrend[];
  /** The published issue, for the share card link. No date, no link. */
  issueDate?: string;
}) {
  const clean = cleanStory(story);
  return (
    <article id={id} className="scroll-mt-24 rounded-[3px] border border-[var(--border)] bg-[var(--surface)]">
      <PanelMeta
        index={1}
        total={total}
        sourceName={clean.source.name}
        sourceUrl={clean.source.url}
        lead
      />
      <div className="px-[18px] py-5 sm:px-6 sm:py-[26px]">
        <h1 className="font-mono text-[clamp(22px,3vw,36px)] font-bold leading-[1.18] tracking-[-0.035em] text-[var(--text-strong)]">
          {clean.title}
        </h1>
        <p className="mt-4 font-sans text-[length:var(--fs-body)] leading-[var(--lh-body)] text-[var(--text-soft)]">
          {clean.body}
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-x-5">
          <div className="flex flex-wrap items-center gap-x-5">
            <a
              href={ensureHttps(clean.source.url)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center font-mono text-[length:var(--fs-label)] font-medium leading-none text-[var(--link)] underline decoration-1 underline-offset-4"
            >
              read the source ↗
            </a>
            {issueDate ? <ShareCardLink target={{ kind: "story", date: issueDate, story: 1 }} subject={clean.title} /> : null}
          </div>
          <TrendPills trends={trends} />
        </div>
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
          Get tomorrow’s five before 9am.
        </h2>
        <p className="mb-[18px] mt-2.5 font-sans text-[15px] leading-[1.6] text-[var(--text-soft)]">
          Five critical payments insights. What happened, what it means, and what to do about it. One email, zero noise.
        </p>
        {children}
        {proof ? (
          <p className="mt-3 font-mono text-[12px] leading-[1.5] text-[var(--muted)]">{proof}</p>
        ) : null}
      </div>
    </section>
  );
}

function StoryRow({
  story,
  index,
  trends,
  issueDate,
}: {
  story: NewsItem;
  index: number;
  trends?: StoryTrend[];
  issueDate?: string;
}) {
  const clean = cleanStory(story);
  return (
    <div className="grid grid-cols-[34px_1fr] gap-1.5 border-b border-[var(--border)] px-5 py-[18px] last:border-b-0">
      <div className="font-mono text-[length:var(--fs-label)] font-medium text-[var(--accent)]">
        {pad(index)}
      </div>
      <div>
        <h2 className="mb-2 font-mono text-[17px] font-semibold leading-[1.35] tracking-[-0.02em] text-[var(--text-strong)]">
          {clean.title}
        </h2>
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <div className="flex flex-wrap items-center gap-x-5">
            <a
              href={ensureHttps(clean.source.url)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center py-3 font-mono text-[12px] leading-snug text-[var(--muted)] hover:text-[var(--link)]"
            >
              src: {clean.source.name} ↗
            </a>
            {issueDate ? <ShareCardLink target={{ kind: "story", date: issueDate, story: index }} subject={clean.title} /> : null}
          </div>
          <TrendPills trends={trends} />
        </div>
      </div>
    </div>
  );
}

export function StoryList({
  stories,
  total,
  trends,
  issueDate,
}: {
  stories: NewsItem[];
  total: number;
  /** Trend links per story, in the order of `stories`. */
  trends?: StoryTrend[][];
  /** The published issue, for the share card links. No date, no links. */
  issueDate?: string;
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
          <StoryRow key={story.title} story={story} index={start + index} trends={trends?.[index]} issueDate={issueDate} />
        ))}
      </div>
    </section>
  );
}

export function PerspectiveNote({ text }: { text?: string | null }) {
  const clean = text ? stripInternalNotes(text).trim() : "";
  if (!clean) return null;
  const [lead, rest] = perspectiveLead(clean);
  return (
    <section
      aria-label="Perspective"
      className="grid gap-2.5 border-b border-[var(--border)] py-[26px] md:grid-cols-[160px_minmax(0,1fr)] md:gap-6 md:pb-9 md:pt-[34px]"
    >
      <div className="font-mono text-[length:var(--fs-label)] leading-[1.4] text-[var(--muted)] md:pt-1">
        <span className="text-[var(--accent)]">{"//"}</span> perspective
        <span className="block text-[12px]">why today matters</span>
      </div>
      <p className="max-w-[64ch] border-l-2 border-[var(--accent)] pl-4 font-sans text-[17px] leading-[1.6] text-[var(--text-soft)] md:pl-5 md:text-[19px]">
        {lead ? (
          <>
            <b className="font-medium text-[var(--text-strong)]">{lead}</b>{" "}
          </>
        ) : null}
        {rest}
      </p>
    </section>
  );
}

function SectionHead({ title, meta }: { title: string; meta?: ReactNode }) {
  return (
    <div className="mb-3.5 mt-10 flex items-baseline justify-between gap-3 sm:mt-14">
      <h2 className="font-mono text-[14px] font-bold text-[var(--text-strong)]">{title}</h2>
      {meta ? (
        <span className="font-mono text-[length:var(--fs-label)] leading-[1.4] text-[var(--muted)]">{meta}</span>
      ) : null}
    </div>
  );
}

/** Stories 02-05 as a calm list that opens in place. */
export function StoryDrawer({
  stories,
  total,
  trends,
  issueDate,
}: {
  stories: NewsItem[];
  total: number;
  /** Trend links per story, in the order of `stories`. */
  trends?: StoryTrend[][];
  /** The published issue, for the share card links. No date, no links. */
  issueDate?: string;
}) {
  if (stories.length === 0) return null;
  const start = total - stories.length + 1;

  return (
    <section>
      <SectionHead
        title="also worth knowing"
        meta={`${stories.length} more · ${pad(start)}–${pad(total)}`}
      />
      <div className="rounded-[3px] border border-[var(--border)] bg-[var(--surface)]">
        {stories.map((story, index) => {
          const clean = cleanStory(story);
          const n = pad(start + index);
          return (
            <div key={clean.title} className="border-t border-[var(--border)] first:border-t-0">
              <details
                id={`story-${n}`}
                className="tpn-row group scroll-mt-24"
              >
                <summary className="grid cursor-pointer grid-cols-[36px_minmax(0,1fr)_18px] items-baseline gap-4 px-[18px] py-4 md:grid-cols-[56px_minmax(0,1fr)_180px_24px] md:px-6 md:py-[18px]">
                  <span className="font-mono text-[length:var(--fs-label)] text-[var(--accent)]">{n}</span>
                  <span className="font-mono text-[17px] font-bold leading-[1.35] tracking-[-0.02em] text-[var(--text-strong)] transition-colors group-hover:text-[var(--accent-hover)]">
                    {clean.title}
                  </span>
                  <span className="hidden text-right font-mono text-[12px] text-[var(--muted)] md:block">
                    {clean.source.name}
                  </span>
                  <span
                    aria-hidden="true"
                    className="tpn-row__glyph text-right font-mono text-[var(--muted)] transition-transform"
                  >
                    +
                  </span>
                </summary>
                <div className="px-[18px] pb-[18px] pl-[70px] md:px-6 md:pb-[22px] md:pl-[96px]">
                  <p className="max-w-[68ch] font-sans text-[length:var(--fs-body)] leading-[var(--lh-body)] text-[var(--text-soft)]">
                    {clean.body}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-x-5">
                    <a
                      href={ensureHttps(clean.source.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center font-mono text-[length:var(--fs-label)] text-[var(--link)] underline decoration-1 underline-offset-4"
                    >
                      read the source ↗
                    </a>
                    {issueDate ? (
                      <ShareCardLink target={{ kind: "story", date: issueDate, story: start + index }} subject={clean.title} />
                    ) : null}
                  </div>
                </div>
              </details>
              {/* Beside the row, not in its <summary>: a link there would sit inside a button. */}
              <TrendPills trends={trends?.[index]} className="-mt-3 pb-2 pl-[70px] pr-[18px] md:pl-[96px] md:pr-6" />
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function CuriosityPanel({
  curiosity,
  now,
  issueDate,
}: {
  curiosity?: Curiosity | null;
  /** The date "years ago" counts from. Defaults to today. */
  now?: Date;
  /** The published issue, for the share card link. No date, no link. */
  issueDate?: string;
}) {
  const text = curiosity?.text ? stripInternalNotes(curiosity.text).trim() : "";
  if (!text) return null;
  const fact = parseCuriosityFact(text, curiosity?.source, now);
  const citationUrl = fact.citation?.url ? ensureHttps(fact.citation.url) : null;

  const body = (
    <div className="px-5 py-[22px] md:px-[34px] md:py-[30px]">
      <p className="font-mono text-[18px] font-bold leading-[1.35] tracking-[-0.02em] text-[var(--text-strong)] md:text-[21px]">
        {fact.hook}
      </p>
      {fact.why ? (
        <div className="mt-[18px] border-t border-dashed border-[var(--border-strong)] pt-4">
          <span className="mb-1.5 block font-mono text-[length:var(--fs-label)] text-[var(--muted)]">
            <span className="text-[var(--accent)]">→</span> why it still matters
          </span>
          <p className="max-w-[60ch] font-sans text-[16px] leading-[1.65] text-[var(--text-soft)]">{fact.why}</p>
        </div>
      ) : null}
      {fact.citation || issueDate ? (
        <div className="mt-[18px] flex flex-wrap items-center justify-between gap-x-5 font-mono text-[12px] text-[var(--muted)]">
          {fact.citation ? (
            <p>
              source:{" "}
              {citationUrl ? (
                <a
                  href={citationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center text-[var(--link)] underline decoration-1 underline-offset-4"
                >
                  {fact.citation.name} ↗
                </a>
              ) : (
                fact.citation.name
              )}
            </p>
          ) : null}
          {issueDate ? <ShareCardLink target={{ kind: "curiosity", date: issueDate }} subject="this fact" /> : null}
        </div>
      ) : null}
    </div>
  );

  return (
    <section id="did-you-know" className="scroll-mt-24">
      <SectionHead title="did you know" meta="one fact, every issue" />
      {fact.year ? (
        <div className="grid overflow-hidden rounded-[3px] border border-[var(--border)] bg-[var(--surface)] md:grid-cols-[minmax(0,0.8fr)_minmax(0,2fr)]">
          {/* From md up the year is sized from this column (cqi), not the viewport, because
              the issue page is narrower than home. JetBrains Mono at -0.06em tracking is
              0.54em per character: 4 characters fit up to 46cqi, a decade up to 37cqi. */}
          <div className="@container flex flex-row flex-wrap items-end gap-x-[18px] gap-y-3 border-b border-[var(--border)] bg-[var(--surface-raised)] px-5 py-[22px] md:flex-col md:items-start md:border-b-0 md:border-r md:px-[30px] md:pb-[26px] md:pt-[30px]">
            <div
              className={`font-mono font-bold leading-[0.85] tracking-[-0.06em] text-[var(--text-strong)] ${
                fact.year.length > 4
                  ? "text-[48px] md:text-[min(35cqi,80px)]"
                  : "text-[64px] md:text-[min(44cqi,128px)]"
              }`}
            >
              {fact.year}
            </div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 font-mono text-[length:var(--fs-label)] text-[var(--muted)]">
              {fact.country ? (
                <>
                  <span className="tpn-cc">{fact.country.code}</span>
                  <span>{fact.country.name}</span>
                </>
              ) : null}
              {fact.yearsAgo ? (
                <span className={fact.country ? "basis-full" : undefined}>
                  {fact.decade ? "~" : ""}
                  {fact.yearsAgo} years ago
                </span>
              ) : null}
            </div>
          </div>
          {body}
        </div>
      ) : (
        <div className="rounded-[3px] border border-[var(--border)] bg-[var(--surface)]">{body}</div>
      )}
    </section>
  );
}

export function WhatsHotPanel({ items }: { items?: WhatsHotItem[] | null }) {
  const visible = (items ?? [])
    .map((item) => ({ ...item, description: stripInternalNotes(item.description).trim() }))
    .filter((item) => item.description.length > 0);
  if (visible.length === 0) return null;
  const regions = dealRegions(visible.map((item) => item.flag));

  return (
    <section id="whats-hot" className="scroll-mt-24">
      <SectionHead
        title="what's hot"
        meta={`${visible.length} ${visible.length === 1 ? "move" : "moves"} · ${regions.join(" / ")}`}
      />
      <DealsTicker count={visible.length}>
        {visible.map((item) => {
          const amount = dealAmount(item.description);
          return (
            <div
              key={`${item.company}-${item.type}-${item.description}`}
              data-deal
              className="tpn-deal flex flex-col gap-2.5 bg-[var(--surface)] p-5 shadow-[1px_0_0_var(--border),0_1px_0_var(--border)] sm:min-h-[210px]"
            >
              <div className="flex items-center justify-between font-mono text-[12px]">
                <span className="tpn-cc" title={item.flag}>
                  {flagToCode(item.flag)}
                </span>
                <span className="lowercase text-[var(--muted)]">{item.type}</span>
              </div>
              <p className="flex items-center gap-2.5 font-mono text-[20px] font-bold leading-[1.1] tracking-[-0.03em] text-[var(--text-strong)] lg:text-[22px]">
                <span className="tpn-ping" aria-hidden="true">
                  <i />
                  <b />
                </span>
                {item.company}
              </p>
              <p className="flex-1 font-sans text-[15px] leading-[1.55] text-[var(--text-soft)]">
                {item.description}
              </p>
              {amount ? (
                <p className="font-mono text-[length:var(--fs-label)] text-[var(--accent)]">{amount}</p>
              ) : null}
              {item.source_url ? (
                <a
                  href={ensureHttps(item.source_url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center font-mono text-[12px] text-[var(--link)] underline decoration-1 underline-offset-4"
                >
                  read more ↗
                </a>
              ) : null}
            </div>
          );
        })}
      </DealsTicker>
    </section>
  );
}

/** Once-per-issue boot sequence. Lines and fade are pure CSS; the inline
 *  script only decides, before first paint, whether to show it. */
export function BootSequence({
  issueDate,
  storyCount,
}: {
  issueDate: string;
  storyCount: number;
}) {
  const lines: Array<[string, boolean]> = [
    [`mounting issue ${issueDate}`, true],
    ["scanning sources · ranking · dedupe", true],
    [`${storyCount} stories survived the editor`, true],
    [`verifying source links ${storyCount}/${storyCount}`, true],
    ["good morning.", false],
  ];
  const script = `(function(){try{var b=document.getElementById("tpn-boot");if(!b)return;var q=new URLSearchParams(location.search);if(q.has("noboot")||matchMedia("(prefers-reduced-motion: reduce)").matches)return;var k="tpn-boot-"+b.getAttribute("data-issue");if(localStorage.getItem(k)&&!q.has("boot"))return;localStorage.setItem(k,"1");b.setAttribute("data-on","");var s=function(){b.setAttribute("data-skip","")};addEventListener("keydown",s,{once:true});b.addEventListener("click",s);}catch(e){}})();`;

  return (
    <>
      <div id="tpn-boot" className="tpn-boot" data-issue={issueDate} aria-hidden="true" suppressHydrationWarning>
        <span className="tpn-boot__skip">skip ↵</span>
        {lines.map(([text, ok], i) => (
          <div
            key={text}
            className={`tpn-boot__line${i === lines.length - 1 ? " tpn-boot__last" : ""}`}
            style={{ ["--i" as string]: i }}
          >
            &gt; {text}
            {ok ? <span className="tpn-boot__ok"> ok</span> : null}
          </div>
        ))}
      </div>
      <script dangerouslySetInnerHTML={{ __html: script }} />
    </>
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
