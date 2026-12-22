"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { highlightParts, MAX_QUERY_LENGTH, MIN_QUERY_LENGTH, normalizeQuery } from "@/lib/searchText";
import type { SearchResult } from "@/lib/trends";

export interface PaletteCommand {
  group: string;
  label: string;
  /** id of the element to scroll to; a <details> target is opened first. */
  target?: string;
  /** Optional id of an element to focus after scrolling. */
  focus?: string;
  /** Page to open instead of scrolling. */
  href?: string;
}

interface PaletteRow extends PaletteCommand {
  key: string;
  detail?: string;
}

const PAGES: PaletteCommand[] = [
  { group: "page", label: "all trends", href: "/trends" },
  { group: "page", label: "archive by month", href: "/archive" },
  { group: "page", label: "latest issue", href: "/" },
  { group: "page", label: "share card studio", href: "/share" },
];

const DEBOUNCE_MS = 140;

interface Found {
  query: string;
  results: SearchResult[];
  /** Why there are no results, when the search itself did not work. */
  error: string | null;
}

const NOTHING_FOUND: Found = { query: "", results: [], error: null };

function resultRow(result: SearchResult, index: number): PaletteRow {
  const date = result.date
    ? new Date(`${result.date}T00:00:00Z`)
        .toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
        .toLowerCase()
    : null;
  return {
    key: `result-${index}-${result.href}`,
    group: result.kind === "trend" ? "trend" : [date, result.source].filter(Boolean).join(" · "),
    label: result.title,
    detail: result.snippet,
    href: result.href,
  };
}

function Highlighted({ text, query }: { text: string; query: string }) {
  return highlightParts(text, query).map((part, index) =>
    part.hit ? (
      <mark key={index} className="bg-transparent text-[var(--accent)]">
        {part.text}
      </mark>
    ) : (
      <span key={index}>{part.text}</span>
    ),
  );
}

/** ⌘K / Ctrl+K: jump around the page, or search every trend and past story.
 *  Keyboard first. The button is the pointer way in; it is hidden on
 *  touch-sized screens unless `showOnTouch` is set. */
export function CommandPalette({ commands, showOnTouch = false }: { commands: PaletteCommand[]; showOnTouch?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const [found, setFound] = useState<Found>(NOTHING_FOUND);
  const inputRef = useRef<HTMLInputElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const answers = useRef(new Map<string, SearchResult[]>());
  /** Enter was pressed before the results for the current query arrived. */
  const enterPending = useRef(false);

  const term = normalizeQuery(query);
  const searching = term.length >= MIN_QUERY_LENGTH;
  const waiting = searching && found.query !== term;

  const rows = useMemo<PaletteRow[]>(() => {
    const local = [...commands, ...PAGES].map((command) => ({ ...command, key: `${command.group}-${command.label}` }));
    if (!term) return local;
    const matches = local.filter((command) => normalizeQuery(`${command.group} ${command.label}`).includes(term));
    // While a new query loads, the last results stay so the list does not blink.
    return searching ? [...matches, ...found.results.map(resultRow)] : matches;
  }, [commands, term, searching, found.results]);
  const localCount = rows.length - (searching ? found.results.length : 0);

  const close = useCallback(() => {
    setOpen(false);
    returnFocus.current?.focus?.();
  }, []);

  const openPalette = useCallback(() => {
    returnFocus.current = document.activeElement as HTMLElement | null;
    enterPending.current = false;
    setQuery("");
    setSelected(0);
    setFound(NOTHING_FOUND);
    setOpen(true);
  }, []);

  const run = useCallback(
    (row: PaletteRow | undefined) => {
      if (!row) return;
      setOpen(false);
      if (row.href) {
        router.push(row.href);
        return;
      }
      const el = row.target ? document.getElementById(row.target) : null;
      if (!el) return;
      if (el instanceof HTMLDetailsElement) el.open = true;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      if (row.focus) {
        window.setTimeout(() => document.getElementById(row.focus!)?.focus(), 400);
      }
    },
    [router],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) close();
        else openPalette();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close, openPalette]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  // Hold the page still behind the dialog. The padding stands in for the
  // scrollbar, so nothing shifts sideways where scrollbars take up room.
  useEffect(() => {
    if (!open) return;
    const { style } = document.body;
    const before = { overflow: style.overflow, paddingRight: style.paddingRight };
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    style.overflow = "hidden";
    if (scrollbar > 0) style.paddingRight = `${scrollbar}px`;
    return () => {
      style.overflow = before.overflow;
      style.paddingRight = before.paddingRight;
    };
  }, [open]);

  useEffect(() => {
    if (!open || !searching) return;
    const known = answers.current.get(term);
    if (known) {
      setFound({ query: term, results: known, error: null });
      return;
    }
    const request = new AbortController();
    const timer = window.setTimeout(async () => {
      let error = "archive search is unavailable. try again.";
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: request.signal });
        if (response.status === 429) error = "too many searches. try again in a minute.";
        const data = await response.json();
        if (!response.ok || !data.ok) throw new Error(data.message);
        answers.current.set(term, data.results);
        setFound({ query: term, results: data.results, error: null });
      } catch {
        if (!request.signal.aborted) setFound({ query: term, results: [], error });
      }
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      request.abort();
    };
  }, [open, searching, term]);

  useEffect(() => {
    if (!open || waiting || !enterPending.current) return;
    enterPending.current = false;
    run(rows[selected]);
  }, [open, waiting, rows, selected, run]);

  useEffect(() => {
    if (open) document.getElementById(`tpn-cmd-${selected}`)?.scrollIntoView({ block: "nearest" });
  }, [open, selected]);

  const onInputKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "Tab") {
      // The field is the only stop in the dialog; keep focus out of the page behind.
      e.preventDefault();
    } else if (e.key === "ArrowDown" && rows.length) {
      e.preventDefault();
      setSelected((s) => (s + 1) % rows.length);
    } else if (e.key === "ArrowUp" && rows.length) {
      e.preventDefault();
      setSelected((s) => (s - 1 + rows.length) % rows.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      // Rows left over from the previous query must not be opened by mistake.
      if (waiting && selected >= localCount) enterPending.current = true;
      else run(rows[selected]);
    }
  };

  const status = !searching
    ? "search trends and every past story"
    : waiting
      ? "searching…"
      : found.error
        ? found.error
        : `${found.results.length === 20 ? "top 20" : found.results.length} from the archive`;

  return (
    <>
      <button
        type="button"
        onClick={openPalette}
        aria-label="Search trends and past stories"
        aria-haspopup="dialog"
        className={`ml-auto rounded-[3px] border border-[var(--border-strong)] px-2 py-1 font-mono text-[12px] text-[var(--muted)] hover:text-[var(--text-strong)] ${
          showOnTouch ? "inline-flex min-h-11 items-center px-3 md:min-h-0 md:px-2" : "hidden md:inline-block"
        }`}
      >
        <span className={showOnTouch ? "hidden md:inline" : undefined}>⌘K&nbsp;</span>search
      </button>
      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Search and jump"
          className="fixed inset-0 z-[95] flex items-start justify-center bg-[var(--scrim)] px-4 pt-[8vh] sm:pt-[14vh]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <div className="w-full max-w-[620px] rounded-[3px] border border-[var(--border-strong)] bg-[var(--surface)]">
            <div className="flex items-center gap-2.5 border-b border-[var(--border)] px-[18px] py-3.5 font-mono">
              <span className="text-[var(--accent)]" aria-hidden="true">&gt;</span>
              <input
                ref={inputRef}
                value={query}
                maxLength={MAX_QUERY_LENGTH}
                onChange={(e) => {
                  enterPending.current = false;
                  setQuery(e.target.value);
                  setSelected(0);
                }}
                onKeyDown={onInputKey}
                placeholder="search trends and past stories…"
                role="combobox"
                aria-label="Search"
                aria-expanded="true"
                aria-autocomplete="list"
                aria-controls="tpn-palette-list"
                aria-activedescendant={rows[selected] ? `tpn-cmd-${selected}` : undefined}
                autoComplete="off"
                spellCheck={false}
                className="min-w-0 flex-1 rounded-[3px] bg-transparent px-1.5 py-1 text-[16px] text-[var(--text-strong)] placeholder:text-[var(--muted)] sm:text-[15px]"
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={close}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[3px] border border-[var(--border)] px-2 text-[12px] text-[var(--muted)] hover:text-[var(--text-strong)] sm:min-h-9"
              >
                esc
              </button>
            </div>
            {/* Fixed height: the panel stays the same size as results come and go. */}
            <ul
              id="tpn-palette-list"
              role="listbox"
              aria-label="Results"
              className="h-[min(50vh,420px)] overflow-y-auto overscroll-contain p-1.5"
            >
              {rows.map((row, i) => (
                <li
                  key={row.key}
                  id={`tpn-cmd-${i}`}
                  role="option"
                  aria-selected={i === selected}
                  onMouseMove={() => setSelected(i)}
                  onClick={() => run(row)}
                  className={`cursor-pointer rounded-[3px] px-3 py-2.5 font-mono text-[13px] ${
                    i === selected
                      ? "bg-[var(--surface-raised)] text-[var(--text-strong)] shadow-[inset_2px_0_0_var(--accent)]"
                      : "text-[var(--text-soft)]"
                  } ${waiting && i >= localCount ? "opacity-60" : ""}`}
                >
                  <div className="flex flex-col justify-between gap-x-3 gap-y-0.5 sm:flex-row">
                    <span className="min-w-0"><Highlighted text={row.label} query={query} /></span>
                    <span className="flex-none text-[12px] leading-[1.7] text-[var(--muted)]">{row.group}</span>
                  </div>
                  {row.detail ? (
                    <p className="mt-0.5 truncate font-sans text-[13px] text-[var(--muted)]">
                      <Highlighted text={row.detail} query={query} />
                    </p>
                  ) : null}
                </li>
              ))}
              {rows.length === 0 && !waiting ? (
                <li role="presentation" className="px-3 py-2.5 font-mono text-[13px] text-[var(--muted)]">no match</li>
              ) : null}
            </ul>
            <div className="flex justify-between gap-3 border-t border-[var(--border)] px-[18px] py-2.5 font-mono text-[12px] text-[var(--muted)]">
              <span role="status">{status}</span>
              <span aria-hidden="true" className="hidden sm:inline">↑↓ move · ↵ open</span>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
