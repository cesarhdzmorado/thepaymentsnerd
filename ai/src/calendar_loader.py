"""Load the curated Trend Radar calendar and choose its Dates ahead.

The Product Lead drafts ``ai/calendar.yml``. Cesar approves changes.
This module is not wired into the daily generator yet.

Window
    The publication day (a Friday, passed as ``as_of``) through that day
    plus ``weeks`` weeks. The default of six weeks is 42 days, and both
    ends are included. A day-precision entry is in the window when its
    date falls in that range. A month or quarter entry is in the window
    when that month or calendar quarter overlaps the range. An entry
    whose period has already ended is past and is left out of Dates
    ahead. It stays in the file.

Order
    Confirmed entries come first, then earlier dates. Entries loaded
    from the file keep their file order when the date and confirmed
    flag match.

Cap
    At most ``limit`` entries (four by default). Slots are filled from
    the in-window entries first, using the order above. If that still
    leaves fewer than ``limit``, the next dated entries after the
    window fill the rest, earliest date first and confirmed first
    within a date. The list is then ordered confirmed-first again.
    Nothing is invented to pad a short list.

Display
    Day precision renders as ``4 Jan 2027``, month precision as
    ``May 2027``, and quarter precision as ``Q1 2027``. An unconfirmed
    day is labelled ``planned``. An unconfirmed month or quarter is
    labelled ``expected``. Confirmed entries have no label.

Invalid rows are dropped and logged. A missing file, unreadable YAML,
or a document that is not a ``calendar`` list still raises, because
there is no row to drop.
"""

from __future__ import annotations

import calendar
import logging
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Mapping, Sequence
from urllib.parse import urlparse

import yaml


logger = logging.getLogger(__name__)

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_CALENDAR_PATH = REPO_ROOT / "ai" / "calendar.yml"
DEFAULT_CONFIG_PATH = REPO_ROOT / "ai" / "config.yml"

PRECISIONS = ("day", "month", "quarter")
MAX_EVENT_WORDS = 15
MONTH_ABBR = (
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
)
MONTH_NAME = (
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
)


class CalendarError(ValueError):
    """The calendar file itself cannot be read."""


@dataclass(frozen=True)
class DroppedEntry:
    """One calendar row that failed validation and was left out."""

    index: int
    event: str
    reasons: tuple[str, ...]


@dataclass(frozen=True)
class LoadedCalendar:
    """Valid rows, in file order, and the rows that were dropped."""

    entries: list[dict]
    dropped: list[DroppedEntry]


def load_calendar(
    path: Path | str = DEFAULT_CALENDAR_PATH,
    config_path: Path | str = DEFAULT_CONFIG_PATH,
) -> LoadedCalendar:
    """Load ``calendar.yml``, drop invalid rows, and log each drop."""
    document = _read_yaml(Path(path))
    rows = _calendar_rows(document)
    return collect_entries(rows, load_trend_names(config_path))


def upcoming(
    as_of: date | datetime | str,
    weeks: int = 6,
    limit: int = 4,
    confirmed_only: bool = False,
    *,
    entries: Sequence[Mapping] | None = None,
    path: Path | str | None = None,
    config_path: Path | str | None = None,
) -> list[dict]:
    """Return the Dates ahead list for the edition published on ``as_of``.

    ``entries``, when given, are already-validated rows (as returned by
    :func:`load_calendar`). Otherwise the curated file is loaded.
    ``confirmed_only`` drops drafts before the window is applied.
    """
    start = _coerce_day(as_of, "as_of")
    window_days = _positive_int(weeks, "weeks") * 7
    cap = _non_negative_int(limit, "limit")
    horizon = start + timedelta(days=window_days)

    if entries is None:
        loaded = load_calendar(
            DEFAULT_CALENDAR_PATH if path is None else path,
            DEFAULT_CONFIG_PATH if config_path is None else config_path,
        )
        rows = loaded.entries
    else:
        rows = [dict(entry) for entry in entries]

    if confirmed_only:
        rows = [entry for entry in rows if entry["confirmed"]]

    in_window: list[tuple[int, dict]] = []
    beyond: list[tuple[int, dict]] = []
    for index, entry in enumerate(rows):
        placed = _place(entry, start, horizon)
        if placed == "past":
            continue
        (in_window if placed == "in_window" else beyond).append((index, entry))

    in_window.sort(key=_confirmed_then_date)
    beyond.sort(key=_next_dated)
    selected = in_window[:cap]
    if len(selected) < cap:
        selected.extend(beyond[: cap - len(selected)])
    selected.sort(key=_confirmed_then_date)
    return [_with_display(entry) for _, entry in selected]


def load_trend_names(config_path: Path | str = DEFAULT_CONFIG_PATH) -> set[str]:
    """Return the ``current_trends`` names from ``ai/config.yml``."""
    document = _read_yaml(Path(config_path))
    if not isinstance(document, dict):
        raise CalendarError(f"{config_path} must be a mapping")
    trends = document.get("current_trends")
    if not isinstance(trends, list):
        raise CalendarError(f"{config_path} is missing current_trends")
    names: set[str] = set()
    for index, trend in enumerate(trends, start=1):
        if not isinstance(trend, dict) or not isinstance(trend.get("name"), str):
            raise CalendarError(f"current_trends entry {index} has no name")
        name = trend["name"].strip()
        if not name:
            raise CalendarError(f"current_trends entry {index} has no name")
        names.add(name)
    return names


def collect_entries(rows: Sequence[object], trend_names: set[str]) -> LoadedCalendar:
    """Validate raw YAML rows. Invalid rows are logged and omitted."""
    entries: list[dict] = []
    dropped: list[DroppedEntry] = []
    for index, row in enumerate(rows, start=1):
        entry, reasons = _validate_row(row, trend_names)
        if reasons:
            event = _event_preview(row)
            dropped.append(DroppedEntry(index, event, tuple(reasons)))
            logger.warning(
                "Dropping calendar entry %s (%s): %s",
                index,
                event,
                "; ".join(reasons),
            )
            continue
        entries.append(entry)
    return LoadedCalendar(entries, dropped)


def display_date(day: date, precision: str) -> str:
    """Format a date the way Dates ahead prints it."""
    if precision == "day":
        return f"{day.day} {MONTH_ABBR[day.month - 1]} {day.year}"
    if precision == "month":
        return f"{MONTH_NAME[day.month - 1]} {day.year}"
    if precision == "quarter":
        quarter = (day.month - 1) // 3 + 1
        return f"Q{quarter} {day.year}"
    raise CalendarError(f"date_precision must be day, month, or quarter, got {precision!r}")


def status_label(precision: str, confirmed: bool) -> str | None:
    """Label an unconfirmed date. Confirmed dates are unlabelled."""
    if confirmed:
        return None
    if precision == "day":
        return "planned"
    return "expected"


def period_bounds(day: date, precision: str) -> tuple[date, date]:
    """Inclusive span covered by a day, the month, or the calendar quarter."""
    if precision == "day":
        return day, day
    if precision == "month":
        last = calendar.monthrange(day.year, day.month)[1]
        return day.replace(day=1), date(day.year, day.month, last)
    if precision == "quarter":
        start_month = ((day.month - 1) // 3) * 3 + 1
        end_month = start_month + 2
        last = calendar.monthrange(day.year, end_month)[1]
        return date(day.year, start_month, 1), date(day.year, end_month, last)
    raise CalendarError(f"date_precision must be day, month, or quarter, got {precision!r}")


def _read_yaml(path: Path) -> object:
    try:
        text = path.read_text(encoding="utf-8")
    except OSError as exc:
        raise CalendarError(f"Could not read {path}: {exc}") from exc
    try:
        return yaml.safe_load(text)
    except yaml.YAMLError as exc:
        raise CalendarError(f"YAML in {path} is invalid: {exc}") from exc


def _calendar_rows(document: object) -> list:
    if not isinstance(document, dict) or not isinstance(document.get("calendar"), list):
        raise CalendarError("Calendar file must contain a calendar list")
    return document["calendar"]


def _validate_row(row: object, trend_names: set[str]) -> tuple[dict | None, list[str]]:
    if not isinstance(row, dict):
        return None, ["entry must be a mapping"]

    reasons: list[str] = []
    parsed = _parse_day(row.get("date"))
    if parsed is None:
        reasons.append("date must be YYYY-MM-DD")

    precision = row.get("date_precision")
    if precision not in PRECISIONS:
        reasons.append("date_precision must be day, month, or quarter")

    event = row.get("event")
    if not isinstance(event, str) or not event.strip() or len(event.split()) > MAX_EVENT_WORDS:
        reasons.append("event must be non-empty and at most 15 words")
    else:
        event = event.strip()

    trend = row.get("trend")
    if not isinstance(trend, str) or trend.strip() not in trend_names:
        shown = trend.strip() if isinstance(trend, str) else trend
        reasons.append(f"trend {shown!r} is not a current_trends name")
    else:
        trend = trend.strip()

    source_url = row.get("source_url")
    if not isinstance(source_url, str) or not source_url.strip():
        reasons.append("source_url must be present")
    elif not _is_http_url(source_url.strip()):
        reasons.append("source_url must be an http(s) URL")
    else:
        source_url = source_url.strip()

    confirmed = row.get("confirmed")
    if not isinstance(confirmed, bool):
        reasons.append("confirmed must be true or false")

    region = row.get("region", "")
    if "region" in row and not isinstance(region, str):
        reasons.append("region must be text")
    elif isinstance(region, str):
        region = region.strip()

    notes = row.get("notes", "")
    if "notes" in row and not isinstance(notes, str):
        reasons.append("notes must be text")
    elif isinstance(notes, str):
        notes = notes.strip()

    if reasons or parsed is None or not isinstance(confirmed, bool):
        return None, reasons

    return (
        {
            "date": parsed.isoformat(),
            "date_precision": precision,
            "event": event,
            "trend": trend,
            "region": region,
            "source_url": source_url,
            "confirmed": confirmed,
            "notes": notes,
            "display_date": display_date(parsed, precision),
            "label": status_label(precision, confirmed),
        },
        [],
    )


def _event_preview(row: object) -> str:
    if isinstance(row, dict) and isinstance(row.get("event"), str) and row["event"].strip():
        return row["event"].strip()
    return "?"


def _parse_day(value: object) -> date | None:
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    if isinstance(value, str):
        try:
            return datetime.strptime(value.strip(), "%Y-%m-%d").date()
        except ValueError:
            return None
    return None


def _coerce_day(value: date | datetime | str, label: str) -> date:
    parsed = _parse_day(value)
    if parsed is None:
        raise CalendarError(f"{label} must be a date or YYYY-MM-DD")
    return parsed


def _positive_int(value: int, label: str) -> int:
    if isinstance(value, bool) or not isinstance(value, int) or value < 1:
        raise CalendarError(f"{label} must be a positive integer")
    return value


def _non_negative_int(value: int, label: str) -> int:
    if isinstance(value, bool) or not isinstance(value, int) or value < 0:
        raise CalendarError(f"{label} must be a non-negative integer")
    return value


def _is_http_url(value: str) -> bool:
    parsed = urlparse(value)
    return parsed.scheme in {"http", "https"} and bool(parsed.hostname) and not any(
        character.isspace() for character in value
    )


def _place(entry: Mapping, start: date, horizon: date) -> str:
    period_start, period_end = period_bounds(_require_day(entry), entry["date_precision"])
    if period_end < start:
        return "past"
    if period_start > horizon:
        return "beyond"
    return "in_window"


def _require_day(entry: Mapping) -> date:
    parsed = _parse_day(entry.get("date"))
    if parsed is None:
        raise CalendarError(f"entry date must be YYYY-MM-DD, got {entry.get('date')!r}")
    return parsed


def _confirmed_then_date(item: tuple[int, Mapping]) -> tuple:
    index, entry = item
    return (0 if entry["confirmed"] else 1, _require_day(entry), index)


def _next_dated(item: tuple[int, Mapping]) -> tuple:
    index, entry = item
    return (_require_day(entry), 0 if entry["confirmed"] else 1, index)


def _with_display(entry: Mapping) -> dict:
    day = _require_day(entry)
    precision = entry["date_precision"]
    confirmed = entry["confirmed"]
    rendered = dict(entry)
    rendered["date"] = day.isoformat()
    rendered["display_date"] = display_date(day, precision)
    rendered["label"] = status_label(precision, confirmed)
    return rendered
