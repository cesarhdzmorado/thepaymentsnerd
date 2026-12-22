"use client";

import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { buttonClasses } from "@/components/ui";
import {
  buildXReply,
  cardDate,
  DEFAULT_LINK_PLACEMENT,
  padStory,
  placeLink,
  SHARE_FORMATS,
  shareCardPath,
  shareDestination,
  shareFileName,
  shareStudioPath,
  X_POST_LIMIT,
  xIntentUrl,
  xPostLength,
  type LinkPlacement,
  type ShareFormat,
  type ShareKind,
  type ShareTheme,
} from "@/lib/shareCopy";
import { issuesFor, selectedCard, settleSelection, type StudioIssue, type StudioSelection, type StudioTrend } from "@/lib/shareStudio";

const KINDS: Array<Option<ShareKind>> = [
  { value: "story", label: "story" },
  { value: "issue", label: "issue" },
  { value: "trend", label: "trend" },
  { value: "curiosity", label: "curiosity" },
];
const FORMATS: Array<Option<ShareFormat>> = [
  { value: "square", label: "1:1", name: "square" },
  { value: "landscape", label: "16:9", name: "wide" },
  { value: "portrait", label: "4:5", name: "portrait" },
];
const THEMES: Array<Option<ShareTheme>> = [
  { value: "dark", label: "dark" },
  { value: "light", label: "light" },
];
const PLACEMENTS: Array<Option<LinkPlacement>> = [
  { value: "reply", label: "link in reply" },
  { value: "post", label: "link in post" },
];

/** Widths that keep the three formats at a similar visual size. */
const PREVIEW_WIDTH: Record<ShareFormat, string> = {
  square: "max-w-[560px]",
  landscape: "max-w-full",
  portrait: "max-w-[480px]",
};

/** Long enough to pass over the options between two choices made with the arrow keys. */
const RENDER_DELAY_MS = 150;

interface Option<Value extends string> {
  value: Value;
  label: string;
  name?: string;
}

const LABEL = "mb-2 block font-mono text-[length:var(--fs-label)] text-[var(--muted)]";

/** A row of choices built on radio buttons, so arrow keys and screen readers work as usual. */
function Segmented<Value extends string>({ legend, hideLegend = false, options, value, onChange }: {
  legend: string;
  hideLegend?: boolean;
  options: Array<Option<Value>>;
  value: Value;
  onChange: (value: Value) => void;
}) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className={hideLegend ? "sr-only" : LABEL}>{legend}</legend>
      <div className="flex gap-px rounded-[3px] border border-[var(--border-strong)] bg-[var(--border-strong)]">
        {options.map((option) => (
          <label
            key={option.value}
            className="relative flex min-h-11 min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 bg-[var(--surface)] px-1.5 font-mono text-[12px] text-[var(--muted)] transition-colors first:rounded-l-[2px] last:rounded-r-[2px] hover:text-[var(--text-strong)] has-[:checked]:bg-[var(--surface-raised)] has-[:checked]:text-[var(--text-strong)] has-[:checked]:shadow-[inset_0_-2px_0_var(--accent)] has-[:focus-visible]:z-10 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)] sm:text-[13px]"
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="absolute inset-0 cursor-pointer appearance-none outline-none"
            />
            <span>{option.label}</span>
            {option.name ? <span>{option.name}</span> : null}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Picker({ label, value, onChange, children }: { label: string; value: string; onChange: (value: string) => void; children: ReactNode }) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className={LABEL}>{label}</label>
      {/* 16px text: anything smaller makes a phone zoom in on focus. */}
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-11 w-full rounded-[3px] border border-[var(--border-input)] bg-[var(--bg)] px-3 font-mono text-[16px] text-[var(--text)] sm:text-[14px]"
      >
        {children}
      </select>
    </div>
  );
}

interface Render {
  path: string;
  image?: { blob: Blob; url: string };
  error?: string;
}

/** Fetches the PNG once; the preview, the download and the copy all use the same bytes. */
function useCardImage(path: string | null, attempt: number): Render | null {
  const [render, setRender] = useState<Render | null>(null);

  useEffect(() => {
    if (!path) return;
    const request = new AbortController();
    let url: string | null = null;
    const timer = window.setTimeout(async () => {
      let error = "the card did not load. try again.";
      try {
        const response = await fetch(path, { signal: request.signal });
        if (response.status === 429) error = "too many cards at once. try again in a minute.";
        if (!response.ok) throw new Error(String(response.status));
        const blob = await response.blob();
        if (request.signal.aborted) return;
        url = URL.createObjectURL(blob);
        setRender({ path, image: { blob, url } });
      } catch {
        if (!request.signal.aborted) setRender({ path, error });
      }
    }, RENDER_DELAY_MS);
    return () => {
      window.clearTimeout(timer);
      request.abort();
      if (url) URL.revokeObjectURL(url);
      // Going back to an earlier choice must not find its revoked image.
      setRender(null);
    };
  }, [path, attempt]);

  // Whatever belongs to an earlier choice is not this card.
  return render && render.path === path ? render : null;
}

function saveBlobUrl(url: string, fileName: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
}

type ImageCopy = "copied" | "unsupported" | "failed";

async function writeImage(blob: Blob): Promise<ImageCopy> {
  if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) return "unsupported";
  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    return "copied";
  } catch {
    return "failed";
  }
}

const ACTION = "min-h-12 w-full px-3 text-[14px]";

export function ShareStudio({ issues, trends, initial }: { issues: StudioIssue[]; trends: StudioTrend[]; initial: StudioSelection }) {
  const [selection, setSelection] = useState(initial);
  const [attempt, setAttempt] = useState(0);
  const [placement, setPlacement] = useState(DEFAULT_LINK_PLACEMENT);
  // An edit belongs to the record it was made for; choosing another one drops it.
  const [edit, setEdit] = useState<{ from: string; text: string } | null>(null);
  const [notice, setNotice] = useState("");
  const noticeTimer = useRef<number | undefined>(undefined);
  const draftId = useId();

  useEffect(() => () => window.clearTimeout(noticeTimer.current), []);

  const card = selectedCard(selection, issues, trends);
  const { format, theme } = selection;
  const look = { format, theme };
  const path = card ? shareCardPath(card.target, look) : null;
  const render = useCardImage(path, attempt);
  const image = render?.image;

  const record = card ? shareStudioPath(card.target) : "";
  const draft = card?.draft[placement] ?? "";
  const edited = edit !== null && edit.from === record && edit.text !== draft;
  const text = edited ? edit.text : draft;
  const length = xPostLength(text);
  const issue = issues.find(({ date }) => date === selection.date);
  const story = issue?.stories.find((item) => item.story === selection.story);

  function choose(change: Partial<StudioSelection>) {
    const next = settleSelection({ ...selection, ...change }, issues, trends);
    setSelection(next);
    setNotice("");
    const target = selectedCard(next, issues, trends)?.target;
    // Keeps the address shareable without a trip to the server or an entry in the history.
    if (target) window.history.replaceState(null, "", shareStudioPath(target, next));
  }

  function moveLink(next: LinkPlacement) {
    if (card) setEdit(edited ? { from: record, text: placeLink(text, shareDestination(card.target), next) } : null);
    setPlacement(next);
    setNotice("");
  }

  /** `stay` is for a note that has to be there when the reader comes back from another tab. */
  function say(message: string, stay = false) {
    window.clearTimeout(noticeTimer.current);
    setNotice(message);
    if (!stay) noticeTimer.current = window.setTimeout(() => setNotice(""), 6000);
  }

  async function copyImage() {
    if (!image) return;
    const result = await writeImage(image.blob);
    if (result === "copied") say("image copied. paste it into your post.");
    else if (result === "unsupported") say("this browser cannot copy images. use download png.");
    else say("the image could not be copied. use download png.");
  }

  /** X takes no image from a link, so the card goes to the clipboard on the way there. */
  async function postOnX(event: MouseEvent<HTMLAnchorElement>) {
    if (!image) {
      say("no card to copy yet — use download png, then attach it in X", true);
      return;
    }
    // A browser only writes to the clipboard from the tab in front, so X opens after the copy.
    // A modified click opens behind this tab and can go ahead.
    const inBackground = event.metaKey || event.ctrlKey;
    const { href } = event.currentTarget;
    if (!inBackground) event.preventDefault();
    const result = await writeImage(image.blob);
    say(
      result === "copied"
        ? "image copied — press ⌘V / Ctrl+V in X to attach"
        : "this browser blocked the image copy — use download png, then attach it in X",
      true,
    );
    if (!inBackground) window.open(href, "_blank", "noopener,noreferrer");
  }

  async function copyReply() {
    if (!card) return;
    try {
      await navigator.clipboard.writeText(buildXReply(card.target));
      say("reply link copied. paste it as the first reply.");
    } catch {
      say("the reply link could not be copied. choose link in post instead.");
    }
  }

  async function copyPost() {
    try {
      await navigator.clipboard.writeText(text);
      say(placement === "post" ? "post copied, link included." : "post copied. the link goes in a reply.");
    } catch {
      const field = document.getElementById(draftId);
      if (field instanceof HTMLTextAreaElement) field.select();
      say("the post could not be copied. it is selected, copy it by hand.");
    }
  }

  const { width, height } = SHARE_FORMATS[format];
  const subject = selection.kind === "trend" ? trends.find(({ slug }) => slug === selection.slug)?.name : cardDate(selection.date);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-x-8">
      <section aria-label="Card" className="grid gap-4 lg:col-start-2">
        <Segmented legend="card" options={KINDS} value={selection.kind} onChange={(kind) => choose({ kind })} />
        {selection.kind === "trend" ? (
          <Picker label="trend" value={selection.slug} onChange={(slug) => choose({ slug })}>
            {trends.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}
          </Picker>
        ) : (
          <Picker label="issue" value={selection.date} onChange={(date) => choose({ date })}>
            {issuesFor(selection.kind, issues).map(({ date }) => <option key={date} value={date}>{cardDate(date)}</option>)}
          </Picker>
        )}
        {selection.kind === "story" && issue ? (
          <div>
            <Segmented
              legend="story"
              options={issue.stories.map((item) => ({ value: String(item.story), label: padStory(item.story) }))}
              value={String(selection.story)}
              onChange={(value) => choose({ story: Number(value) })}
            />
            {/* Two lines are kept for the title, so a longer one does not move the controls. */}
            <p className="mt-2.5 line-clamp-2 min-h-[42px] font-mono text-[13px] leading-[21px] text-[var(--text-soft)]">{story?.title}</p>
          </div>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-[1.6fr_1fr] lg:grid-cols-1 xl:grid-cols-[2.4fr_1fr]">
          <Segmented legend="format" options={FORMATS} value={format} onChange={(value) => choose({ format: value })} />
          <Segmented legend="theme" options={THEMES} value={theme} onChange={(value) => choose({ theme: value })} />
        </div>
      </section>

      <section
        aria-label="Preview"
        aria-busy={Boolean(card) && !render}
        className="rounded-[3px] border border-[var(--border)] bg-[var(--surface)] lg:col-start-1 lg:row-span-2 lg:row-start-1"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-3.5 py-2.5 font-mono text-[12px] text-[var(--muted)] sm:px-[18px]">
          <span><em className="not-italic text-[var(--accent)]">preview</em> png</span>
          <span>{width}×{height}</span>
        </div>
        <div className="p-3.5 sm:p-[18px]">
          {/* The frame has the card's shape before the card arrives, so nothing moves when it does. */}
          <div
            className={`relative mx-auto flex items-center justify-center overflow-hidden border border-[var(--border)] bg-[var(--surface-raised)] ${PREVIEW_WIDTH[format]}`}
            style={{ aspectRatio: `${width} / ${height}` }}
          >
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element -- a blob URL, already at its final size
              <img src={image.url} alt={`${selection.kind} card, ${subject ?? ""}${story && selection.kind === "story" ? `: ${story.title}` : ""}`} width={width} height={height} className="block h-full w-full" />
            ) : render?.error ? (
              <div role="alert" className="px-5 text-center font-mono text-[13px] leading-[1.6] text-[var(--text)]">
                <p>{render.error}</p>
                <button type="button" onClick={() => setAttempt((count) => count + 1)} className={buttonClasses({ variant: "secondary", size: "sm", className: "mt-3 min-h-11" })}>
                  try again
                </button>
              </div>
            ) : (
              <p className="px-5 text-center font-mono text-[13px] text-[var(--muted)]">{card ? "drawing…" : "nothing published to draw here."}</p>
            )}
          </div>
        </div>
      </section>

      <section aria-label="Post" className="lg:col-start-2">
        <div className="mb-2 flex items-baseline justify-between gap-3 font-mono text-[length:var(--fs-label)] text-[var(--muted)]">
          <label htmlFor={draftId}>x post</label>
          <span className="flex items-baseline gap-3">
            {edited ? (
              <button type="button" onClick={() => setEdit(null)} className="-my-3.5 min-h-11 rounded-[3px] px-1 underline underline-offset-4 hover:text-[var(--link)]">
                reset
              </button>
            ) : null}
            <span className={`tabular-nums ${length > X_POST_LIMIT ? "text-[var(--error)]" : ""}`}>
              {length} / {X_POST_LIMIT}
            </span>
          </span>
        </div>
        {/* Above the draft, whose height depends on it, so the toggle never moves under the pointer. */}
        <Segmented legend="link" hideLegend options={PLACEMENTS} value={placement} onChange={moveLink} />
        <textarea
          id={draftId}
          value={text}
          onChange={(event) => setEdit({ from: record, text: event.target.value })}
          className={`mt-2.5 block w-full resize-y rounded-[3px] border border-[var(--border-input)] bg-[var(--bg)] px-3.5 py-3 font-sans text-[16px] leading-[1.55] text-[var(--text)] [overflow-wrap:anywhere] sm:text-[15px] ${placement === "reply" ? "h-[262px] sm:h-[214px]" : "h-[376px] sm:h-[284px]"}`}
        />
        {placement === "reply" ? (
          <button type="button" disabled={!card} onClick={copyReply} className={buttonClasses({ variant: "secondary", className: `mt-2.5 ${ACTION}` })}>
            Copy reply link
          </button>
        ) : null}
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={!image}
            onClick={() => {
              if (image && card) saveBlobUrl(image.url, shareFileName(card.target, look));
            }}
            className={buttonClasses({ className: ACTION })}
          >
            Download PNG
          </button>
          <button type="button" disabled={!image} onClick={copyImage} className={buttonClasses({ variant: "secondary", className: ACTION })}>
            Copy image
          </button>
          <button type="button" disabled={!text.trim()} onClick={copyPost} className={buttonClasses({ variant: "secondary", className: ACTION })}>
            Copy X post
          </button>
          {text.trim() ? (
            <a href={xIntentUrl(text)} target="_blank" rel="noopener noreferrer" onClick={postOnX} className={buttonClasses({ variant: "secondary", className: ACTION })}>
              Post on X ↗
            </a>
          ) : (
            <button type="button" disabled className={buttonClasses({ variant: "secondary", className: ACTION })}>Post on X ↗</button>
          )}
        </div>
        {/* One line that is always there, so feedback replaces the hint instead of pushing the page. */}
        <p role="status" className={`mt-3 min-h-[38px] font-mono text-[12px] leading-[19px] ${notice ? "text-[var(--text)]" : "text-[var(--muted)]"}`}>
          {notice || "post on x copies the image first, so you can paste it into the post."}
        </p>
      </section>
    </div>
  );
}
