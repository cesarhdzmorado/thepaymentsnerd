"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export interface PaletteCommand {
  group: string;
  label: string;
  /** id of the element to scroll to; a <details> target is opened first. */
  target: string;
  /** Optional id of an element to focus after scrolling. */
  focus?: string;
}

/** ⌘K / Ctrl+K jump list for the homepage. Keyboard first; the button is the
 *  pointer way in and is hidden on touch-sized screens. */
export function CommandPalette({ commands }: { commands: PaletteCommand[] }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? commands.filter((c) => `${c.group} ${c.label}`.toLowerCase().includes(q)) : commands;
  }, [commands, query]);

  const close = useCallback(() => {
    setOpen(false);
    returnFocus.current?.focus?.();
  }, []);

  const openPalette = useCallback(() => {
    returnFocus.current = document.activeElement as HTMLElement | null;
    setQuery("");
    setSelected(0);
    setOpen(true);
  }, []);

  const run = useCallback((command: PaletteCommand | undefined) => {
    if (!command) return;
    setOpen(false);
    const el = document.getElementById(command.target);
    if (!el) return;
    if (el instanceof HTMLDetailsElement) el.open = true;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    if (command.focus) {
      window.setTimeout(() => document.getElementById(command.focus!)?.focus(), 400);
    }
  }, []);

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

  const onInputKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "ArrowDown" && shown.length) {
      e.preventDefault();
      setSelected((s) => (s + 1) % shown.length);
    } else if (e.key === "ArrowUp" && shown.length) {
      e.preventDefault();
      setSelected((s) => (s - 1 + shown.length) % shown.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      run(shown[selected]);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={openPalette}
        aria-label="Open the jump list"
        className="ml-auto hidden rounded-[3px] border border-[var(--border-strong)] px-2 py-1 font-mono text-[12px] text-[var(--muted)] hover:text-[var(--text-strong)] md:inline-block"
      >
        ⌘K jump
      </button>
      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Jump to"
          className="fixed inset-0 z-[95] flex items-start justify-center bg-[rgba(4,8,6,0.78)] px-4 pt-[14vh]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <div className="w-full max-w-[620px] rounded-[3px] border border-[var(--border-strong)] bg-[var(--surface)]">
            <div className="flex gap-2.5 border-b border-[var(--border)] px-[18px] py-3.5 font-mono">
              <span className="text-[var(--accent)]" aria-hidden="true">&gt;</span>
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelected(0);
                }}
                onKeyDown={onInputKey}
                placeholder="jump to a story, subscribe…"
                aria-label="Search"
                aria-controls="tpn-palette-list"
                aria-activedescendant={shown[selected] ? `tpn-cmd-${selected}` : undefined}
                className="flex-1 bg-transparent text-[15px] text-[var(--text-strong)] outline-none placeholder:text-[var(--muted)]"
              />
            </div>
            <ul id="tpn-palette-list" role="listbox" className="max-h-[50vh] overflow-auto p-1.5">
              {shown.length === 0 ? (
                <li className="px-3 py-2.5 font-mono text-[13px] text-[var(--muted)]">no match</li>
              ) : (
                shown.map((command, i) => (
                  <li
                    key={`${command.group}-${command.label}`}
                    id={`tpn-cmd-${i}`}
                    role="option"
                    aria-selected={i === selected}
                    onMouseEnter={() => setSelected(i)}
                    onClick={() => run(command)}
                    className={`flex cursor-pointer justify-between gap-3 rounded-[2px] px-3 py-2.5 font-mono text-[13px] ${
                      i === selected
                        ? "bg-[var(--surface-raised)] text-[var(--text-strong)] shadow-[inset_2px_0_0_var(--accent)]"
                        : "text-[var(--text-soft)]"
                    }`}
                  >
                    <span>{command.label}</span>
                    <span className="flex-none text-[11px] text-[var(--muted)]">{command.group}</span>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      ) : null}
    </>
  );
}
