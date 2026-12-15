r"""Strip leaked verification notes from six stored newsletter editions.

Dry run by default. Nothing is written unless --apply is set. The stripper is
sanitize_published_newsletter from ai/src/tools.py, the same function the
publisher uses before it writes newsletter.json.

The script reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from
the environment. It does not load dotenv files. It prints the project URL
host before it opens a client.

From the repository root, with those two variables already exported:

    NEXT_PUBLIC_SUPABASE_URL="$NEXT_PUBLIC_SUPABASE_URL" \
    SUPABASE_SERVICE_ROLE_KEY="$SUPABASE_SERVICE_ROLE_KEY" \
    python -m ai.scripts.cleanup_verification_notes

    NEXT_PUBLIC_SUPABASE_URL="$NEXT_PUBLIC_SUPABASE_URL" \
    SUPABASE_SERVICE_ROLE_KEY="$SUPABASE_SERVICE_ROLE_KEY" \
    python -m ai.scripts.cleanup_verification_notes --apply

--apply writes ./verification-notes-backup-<UTC timestamp>.json in the
current directory before it updates any row. The UTC timestamp is
YYYYMMDDTHHMMSSZ. Each backup object has id, date (publication_date), and
the full original content. If that file cannot be written, the script
aborts and updates nothing.

Restore prints a diff unless --apply is also set:

    NEXT_PUBLIC_SUPABASE_URL="$NEXT_PUBLIC_SUPABASE_URL" \
    SUPABASE_SERVICE_ROLE_KEY="$SUPABASE_SERVICE_ROLE_KEY" \
    python -m ai.scripts.cleanup_verification_notes \
      --restore ./verification-notes-backup-<UTC timestamp>.json --apply
"""

from __future__ import annotations

import argparse
import copy
import difflib
import json
import os
import re
import sys
from dataclasses import dataclass, field
from datetime import date as date_type
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Sequence
from urllib.parse import urlparse

if __name__ == "__main__" and __package__ is None:
    sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from ai.src.tools import sanitize_published_newsletter


TABLE = "newsletters"
DATE_COLUMN = "publication_date"
CONTENT_COLUMN = "content"
PRIMARY_KEY = "id"

# Historical scan found leaked notes only on these publication dates.
# A date outside this set is rejected when passed and ignored if a query returns it.
ALLOWED_DATES = frozenset({
    "2026-11-04",
    "2026-11-10",
    "2026-11-20",
    "2026-11-29",
    "2026-12-07",
    "2026-12-08",
})

_DATE_PREFIX = re.compile(r"^(\d{4}-\d{2}-\d{2})")


@dataclass
class EditionReport:
    date: str
    status: str
    removed_lines: int = 0
    diff: str = ""


@dataclass
class RunResult:
    text: str
    editions: list[EditionReport] = field(default_factory=list)
    updated_ids: list[str] = field(default_factory=list)
    backup_path: Path | None = None
    skipped: list[str] = field(default_factory=list)


def project_host(url: str) -> str:
    """Return the hostname only, never userinfo, path, or query."""
    return urlparse(url.strip()).hostname or ""


def resolve_dates(requested: Sequence[str] | None) -> list[str]:
    """Return the dates to touch. Reject the whole run if any date is outside the allowlist."""
    if not requested:
        return sorted(ALLOWED_DATES)
    rejected: list[str] = []
    chosen: list[str] = []
    for raw in requested:
        candidate = str(raw).strip()
        if candidate not in ALLOWED_DATES:
            rejected.append(candidate)
        elif candidate not in chosen:
            chosen.append(candidate)
    if rejected:
        raise ValueError(
            "Refusing dates outside the allowlist: " + ", ".join(rejected)
        )
    return sorted(chosen)


def normalize_date(value: Any) -> str:
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, date_type):
        return value.isoformat()
    if value is None:
        return ""
    match = _DATE_PREFIX.match(str(value).strip())
    return match.group(1) if match else ""


def count_removed_lines(diff: str) -> int:
    """Count unified-diff deletions, excluding the --- file header."""
    return sum(
        1
        for line in diff.splitlines()
        if line.startswith("-") and not line.startswith("---")
    )


def content_diff(edition_date: str, before: dict, after: dict) -> str:
    before_text = json.dumps(before, indent=2, ensure_ascii=False, sort_keys=True) + "\n"
    after_text = json.dumps(after, indent=2, ensure_ascii=False, sort_keys=True) + "\n"
    return "".join(
        difflib.unified_diff(
            before_text.splitlines(keepends=True),
            after_text.splitlines(keepends=True),
            fromfile=f"{edition_date} content (before)",
            tofile=f"{edition_date} content (after)",
        )
    )


def backup_file_path(directory: Path, now: datetime) -> Path:
    moment = now if now.tzinfo is not None else now.replace(tzinfo=timezone.utc)
    stamp = moment.astimezone(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    return directory / f"verification-notes-backup-{stamp}.json"


def display_path(path: Path) -> str:
    if path.parent == Path("."):
        return f"./{path.name}"
    return str(path)


def write_backup(path: Path, rows: list[dict]) -> None:
    """Write the original rows. Abort, without updating, if the file cannot be saved."""
    payload = json.dumps(rows, indent=2, ensure_ascii=False, sort_keys=True) + "\n"
    temporary = path.with_name(f".{path.name}.tmp")
    try:
        if path.exists() and not path.is_file():
            raise IsADirectoryError(path)
        temporary.write_text(payload, encoding="utf-8")
        written = json.loads(temporary.read_text(encoding="utf-8"))
        if written != rows:
            raise OSError(f"backup read-back did not match the original rows: {path}")
        temporary.replace(path)
    except (OSError, TypeError, ValueError, json.JSONDecodeError) as exc:
        print(f"Aborting: could not write backup to {path}: {exc}", file=sys.stderr)
        raise SystemExit(1) from exc
    finally:
        try:
            temporary.unlink()
        except FileNotFoundError:
            pass
        except OSError:
            pass


def fetch_rows(client: Any, dates: list[str]) -> tuple[list[dict], list[str]]:
    """Load allowlisted editions. Drop every returned row whose date was not requested."""
    response = (
        client.table(TABLE)
        .select(f"{PRIMARY_KEY}, {DATE_COLUMN}, {CONTENT_COLUMN}")
        .in_(DATE_COLUMN, list(dates))
        .execute()
    )
    data = getattr(response, "data", None) or []
    if not isinstance(data, list):
        raise RuntimeError("newsletters query did not return a list")

    selected = set(dates)
    kept: list[dict] = []
    skipped: list[str] = []
    seen_ids: set[str] = set()
    for row in data:
        if not isinstance(row, dict):
            skipped.append("non-object row")
            continue
        edition_date = normalize_date(row.get(DATE_COLUMN))
        row_id = str(row.get(PRIMARY_KEY) or "").strip()
        if edition_date not in ALLOWED_DATES or edition_date not in selected:
            skipped.append(f"{edition_date or 'unknown date'} (outside the allowlist)")
            continue
        if not row_id:
            skipped.append(f"{edition_date} (missing id)")
            continue
        if row_id in seen_ids:
            skipped.append(f"{edition_date} (duplicate id {row_id})")
            continue
        content = row.get(CONTENT_COLUMN)
        if not isinstance(content, dict):
            skipped.append(f"{edition_date} (content is not an object)")
            continue
        seen_ids.add(row_id)
        kept.append({
            "id": row_id,
            "date": edition_date,
            "content": copy.deepcopy(content),
        })
    kept.sort(key=lambda item: (item["date"], item["id"]))
    return kept, skipped


def _line_phrase(count: int) -> str:
    noun = "line" if count == 1 else "lines"
    return f"{count} {noun} removed"


def _render(
    *,
    mode: str,
    selected: list[str],
    editions: list[EditionReport],
    skipped: list[str],
    backup_path: Path | None,
    updated_count: int,
    closing: str,
) -> str:
    parts = [
        f"Allowlist: {', '.join(sorted(ALLOWED_DATES))}",
        f"Selected: {', '.join(selected)}",
        f"Mode: {mode}",
    ]
    for label in skipped:
        parts.append(f"Ignoring {label}.")
    by_date = {edition.date: edition for edition in editions}
    for edition_date in selected:
        edition = by_date.get(edition_date)
        parts.append(f"=== {edition_date} ===")
        if edition is None or edition.status == "missing":
            parts.append("not found")
            continue
        if edition.status == "absent":
            parts.append("not in backup")
            continue
        if edition.status == "unchanged":
            parts.append("no changes")
            continue
        parts.append(edition.diff.rstrip("\n"))
    parts.append("Summary")
    for edition_date in selected:
        edition = by_date.get(edition_date)
        if edition is None or edition.status == "missing":
            parts.append(f"{edition_date}: not found")
        elif edition.status == "absent":
            parts.append(f"{edition_date}: not in backup")
        else:
            parts.append(f"{edition_date}: {_line_phrase(edition.removed_lines)}")
    if backup_path is not None:
        parts.append(f"Wrote backup: {display_path(backup_path)}")
    if updated_count:
        noun = "row" if updated_count == 1 else "rows"
        parts.append(f"Updated {updated_count} {noun}.")
    if closing:
        parts.append(closing)
    return "\n".join(parts) + "\n"


def _prepare(rows: list[dict]) -> list[dict]:
    prepared = []
    for row in rows:
        original = copy.deepcopy(row["content"])
        cleaned = sanitize_published_newsletter(copy.deepcopy(original))
        diff = ""
        removed = 0
        changed = cleaned != original
        if changed:
            diff = content_diff(row["date"], original, cleaned)
            removed = count_removed_lines(diff)
        prepared.append({
            "id": row["id"],
            "date": row["date"],
            "original": original,
            "cleaned": cleaned,
            "changed": changed,
            "diff": diff,
            "removed": removed,
        })
    return prepared


def _edition_reports(selected: list[str], prepared: list[dict]) -> list[EditionReport]:
    by_date: dict[str, list[dict]] = {}
    for item in prepared:
        by_date.setdefault(item["date"], []).append(item)
    reports = []
    for edition_date in selected:
        items = by_date.get(edition_date)
        if not items:
            reports.append(EditionReport(date=edition_date, status="missing"))
            continue
        removed = sum(item["removed"] for item in items)
        changed = any(item["changed"] for item in items)
        diff = "\n".join(item["diff"].rstrip("\n") for item in items if item["changed"])
        reports.append(
            EditionReport(
                date=edition_date,
                status="changed" if changed else "unchanged",
                removed_lines=removed,
                diff=diff,
            )
        )
    return reports


def cleanup(
    client: Any,
    *,
    apply: bool = False,
    dates: Sequence[str] | None = None,
    backup_dir: Path | None = None,
    now: datetime | None = None,
) -> RunResult:
    """Diff the allowlisted editions. Update content by id only when apply is set and it changed."""
    selected = resolve_dates(dates)
    rows, skipped = fetch_rows(client, selected)
    prepared = _prepare(rows)
    changes = [item for item in prepared if item["changed"]]
    editions = _edition_reports(selected, prepared)
    preview = _render(
        mode="apply" if apply else "dry run",
        selected=selected,
        editions=editions,
        skipped=skipped,
        backup_path=None,
        updated_count=0,
        closing="",
    )
    print(preview, end="")

    backup_path = None
    if apply and changes:
        directory = Path(backup_dir) if backup_dir is not None else Path(".")
        backup_path = backup_file_path(directory, now or datetime.now(timezone.utc))
        # Backup first. write_backup aborts the process if the file cannot be saved,
        # so the updates below never run.
        write_backup(
            backup_path,
            [
                {"id": item["id"], "date": item["date"], "content": item["original"]}
                for item in changes
            ],
        )
        for item in changes:
            (
                client.table(TABLE)
                .update({CONTENT_COLUMN: item["cleaned"]})
                .eq(PRIMARY_KEY, item["id"])
                .execute()
            )
        noun = "row" if len(changes) == 1 else "rows"
        tail = (
            f"Wrote backup: {display_path(backup_path)}\n"
            f"Updated {len(changes)} {noun}.\n"
            "Apply finished.\n"
        )
    elif changes:
        tail = "Dry run: no updates were sent.\n"
    else:
        tail = "No content changes.\n"
    print(tail, end="")
    return RunResult(
        text=preview + tail,
        editions=editions,
        updated_ids=[item["id"] for item in changes] if apply else [],
        backup_path=backup_path,
        skipped=skipped,
    )


def _backup_items(backup_path: Path) -> list[dict]:
    loaded = json.loads(backup_path.read_text(encoding="utf-8"))
    if not isinstance(loaded, list):
        raise ValueError("Backup file must be a JSON list")
    return loaded


def restore(
    client: Any,
    backup_path: Path,
    *,
    apply: bool = False,
    dates: Sequence[str] | None = None,
) -> RunResult:
    """Put backup content back onto the same id. Dates outside the allowlist are ignored."""
    selected = resolve_dates(dates)
    selected_set = set(selected)
    items = _backup_items(backup_path)
    rows, fetch_skipped = fetch_rows(client, selected)
    current = {row["id"]: row for row in rows}
    skipped = list(fetch_skipped)
    plans = []
    for item in items:
        if not isinstance(item, dict):
            skipped.append("backup entry is not an object")
            continue
        edition_date = normalize_date(item.get("date") or item.get(DATE_COLUMN))
        row_id = str(item.get("id") or "").strip()
        if edition_date not in ALLOWED_DATES or edition_date not in selected_set:
            skipped.append(f"{edition_date or row_id or 'unknown date'} (outside the allowlist)")
            continue
        stored = current.get(row_id)
        if stored is None or stored["date"] != edition_date:
            skipped.append(f"{edition_date} id={row_id or '(missing)'} (not an allowlisted stored row)")
            continue
        content = item.get("content")
        if not isinstance(content, dict):
            skipped.append(f"{edition_date} (backup content is not an object)")
            continue
        original = copy.deepcopy(content)
        changed = original != stored["content"]
        diff = content_diff(edition_date, stored["content"], original) if changed else ""
        plans.append({
            "id": row_id,
            "date": edition_date,
            "content": original,
            "changed": changed,
            "diff": diff,
            "removed": count_removed_lines(diff) if changed else 0,
        })

    changes = [item for item in plans if item["changed"]]
    if apply and changes:
        for item in changes:
            (
                client.table(TABLE)
                .update({CONTENT_COLUMN: item["content"]})
                .eq(PRIMARY_KEY, item["id"])
                .execute()
            )

    editions = []
    plans_by_date: dict[str, list[dict]] = {}
    for item in plans:
        plans_by_date.setdefault(item["date"], []).append(item)
    for edition_date in selected:
        grouped = plans_by_date.get(edition_date)
        if not grouped:
            editions.append(EditionReport(date=edition_date, status="absent"))
            continue
        removed = sum(item["removed"] for item in grouped)
        changed = any(item["changed"] for item in grouped)
        diff = "\n".join(item["diff"].rstrip("\n") for item in grouped if item["changed"])
        editions.append(
            EditionReport(
                date=edition_date,
                status="changed" if changed else "unchanged",
                removed_lines=removed,
                diff=diff,
            )
        )
    if changes and not apply:
        closing = "Dry run: no updates were sent."
    elif not changes:
        closing = "No content changes."
    else:
        closing = "Restore finished."
    text = _render(
        mode="restore apply" if apply else "restore dry run",
        selected=selected,
        editions=editions,
        skipped=skipped,
        backup_path=None,
        updated_count=len(changes) if apply else 0,
        closing=closing,
    )
    print(text, end="")
    return RunResult(
        text=text,
        editions=editions,
        updated_ids=[item["id"] for item in changes] if apply else [],
        backup_path=None,
        skipped=skipped,
    )


def connect(url: str, key: str) -> Any:
    from supabase import create_client

    return create_client(url, key)


def _read_backup_for_cli(path: Path) -> int | None:
    if not path.is_file():
        print(f"Backup file not found: {path}", file=sys.stderr)
        return 2
    try:
        loaded = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        print(f"Could not read backup {path}: {exc}", file=sys.stderr)
        return 2
    if not isinstance(loaded, list):
        print("Backup file must be a JSON list.", file=sys.stderr)
        return 2
    return None


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description=__doc__,
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument(
        "--apply",
        action="store_true",
        help="Write changes. Without this flag the command only prints diffs.",
    )
    parser.add_argument(
        "--restore",
        metavar="BACKUP_JSON",
        help="Restore content from a backup file. Still requires --apply to write.",
    )
    parser.add_argument(
        "--date",
        action="append",
        dest="dates",
        help="Limit the run to one allowlisted publication date. Repeatable. Any other date aborts the run.",
    )
    args = parser.parse_args(list(argv) if argv is not None else None)

    try:
        resolve_dates(args.dates)
    except ValueError as exc:
        print(exc, file=sys.stderr)
        return 2

    if args.restore:
        failed = _read_backup_for_cli(Path(args.restore))
        if failed is not None:
            return failed

    url = os.environ.get("NEXT_PUBLIC_SUPABASE_URL", "").strip()
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    host = project_host(url) if url else ""
    if url:
        print(f"Supabase project host: {host or '(unparseable)'}", flush=True)
    if not url or not key or not host:
        print(
            "NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.",
            file=sys.stderr,
        )
        return 2

    try:
        client = connect(url, key)
    except Exception as exc:
        print(f"Could not create the Supabase client ({type(exc).__name__}).", file=sys.stderr)
        return 1

    try:
        if args.restore:
            restore(client, Path(args.restore), apply=args.apply, dates=args.dates)
        else:
            cleanup(client, apply=args.apply, dates=args.dates)
    except SystemExit:
        raise
    except Exception as exc:
        print(f"Cleanup failed ({type(exc).__name__}): {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
