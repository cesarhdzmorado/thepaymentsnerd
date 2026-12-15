"""Tests for the curated Trend Radar calendar."""

import tempfile
import unittest
from datetime import date, datetime, timedelta
from pathlib import Path

from ai.src.calendar_loader import (
    CalendarError,
    display_date,
    load_calendar,
    status_label,
    upcoming,
)


REPO_ROOT = Path(__file__).resolve().parents[2]
MAIN_PATH = REPO_ROOT / "ai" / "src" / "main.py"
LOGGER = "ai.src.calendar_loader"
FRIDAY = date(2027, 1, 8)
WINDOW_END = FRIDAY + timedelta(days=42)


def _valid_row(**overrides) -> str:
    row = {
        "date": "2027-01-09",
        "date_precision": "day",
        "event": "A valid dated event stays",
        "trend": "EU/UK Payments Regulation",
        "region": "UK",
        "source_url": "https://example.com/ok",
        "confirmed": True,
    }
    row.update(overrides)
    lines = ["  - date: " + _yaml_scalar(row["date"])]
    for key in (
        "date_precision", "event", "trend", "region", "source_url", "confirmed", "notes",
    ):
        if key not in row or row[key] is None:
            continue
        lines.append(f"    {key}: {_yaml_scalar(row[key])}")
    return "\n".join(lines)


def _yaml_scalar(value) -> str:
    if isinstance(value, bool):
        return "true" if value else "false"
    text = str(value)
    if text in {"true", "false"} or text == "":
        return f'"{text}"' if text else '""'
    if any(character in text for character in ":#{}[]&*!|>'\"%@`"):
        escaped = text.replace("\\", "\\\\").replace('"', '\\"')
        return f'"{escaped}"'
    return f'"{text}"'


def _entry(**overrides) -> dict:
    row = {
        "date": "2027-01-09",
        "date_precision": "day",
        "event": "Example event",
        "trend": "EU/UK Payments Regulation",
        "region": "UK",
        "source_url": "https://example.com/source",
        "confirmed": True,
        "notes": "",
    }
    row.update(overrides)
    return row


class TestRealCalendar(unittest.TestCase):
    """The curated file is checked the way ai/config.yml is checked."""

    def test_real_calendar_drops_nothing(self):
        with self.assertNoLogs(LOGGER, level="WARNING"):
            loaded = load_calendar()

        self.assertEqual(loaded.dropped, [])
        self.assertEqual(len(loaded.entries), 18)
        by_event = {entry["event"]: entry for entry in loaded.entries}

        fednow = by_event["FedNow starts supporting the US leg of cross-border payments"]
        self.assertEqual(fednow["date"], "2027-01-04")
        self.assertEqual(fednow["display_date"], "4 Jan 2027")
        self.assertIsNone(fednow["label"])
        self.assertTrue(fednow["confirmed"])
        self.assertEqual(fednow["trend"], "Real-Time Payments & Cross-Border Infrastructure")

        ing = by_event["ING plans Dutch launch of AI assistant that executes customer payments"]
        self.assertEqual(ing["date"], "2027-01-01")
        self.assertEqual(ing["date_precision"], "quarter")
        self.assertEqual(ing["display_date"], "Q1 2027")
        self.assertEqual(ing["label"], "expected")

        may = by_event[
            "PSR plans to publish APP scam reimbursement decision and revised directions"
        ]
        self.assertEqual(may["display_date"], "May 2027")
        self.assertEqual(may["label"], "expected")

        npci = by_event["NPCI deadline for UPI apps to meet the 30% market-share cap"]
        self.assertEqual(npci["display_date"], "31 Dec 2026")
        self.assertEqual(npci["label"], "planned")
        self.assertEqual({entry["label"] for entry in loaded.entries}, {None, "planned", "expected"})

    def test_launch_friday_uses_the_window_order_and_cap(self):
        self.assertEqual(FRIDAY.strftime("%A"), "Friday")
        self.assertEqual(WINDOW_END, date(2027, 2, 19))

        chosen = upcoming(FRIDAY)
        self.assertEqual(
            [entry["event"] for entry in chosen],
            [
                "Banks outside the euro area must be able to receive instant euro payments",
                "GENIUS Act takes effect, with OCC and FDIC stablecoin final rules",
                "Brazil Pix hybrid billing rules take effect to prevent duplicate payments",
                "ING plans Dutch launch of AI assistant that executes customer payments",
            ],
        )
        self.assertEqual(
            [entry["display_date"] for entry in chosen],
            ["9 Jan 2027", "18 Jan 2027", "1 Feb 2027", "Q1 2027"],
        )
        self.assertEqual(
            [entry["label"] for entry in chosen],
            [None, None, None, "expected"],
        )

    def test_daily_generator_does_not_load_the_calendar_yet(self):
        source = MAIN_PATH.read_text(encoding="utf-8")
        self.assertNotIn("calendar_loader", source)
        self.assertNotIn("calendar.yml", source)


class TestValidation(unittest.TestCase):
    def _write(self, body: str) -> Path:
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        path = Path(directory.name) / "calendar.yml"
        path.write_text(body, encoding="utf-8")
        return path

    def _load(self, body: str):
        path = self._write("calendar:\n" + body + "\n")
        with self.assertLogs(LOGGER, level="WARNING") as logs:
            loaded = load_calendar(path)
        return loaded, logs

    def test_unknown_trend_is_dropped_and_logged(self):
        loaded, logs = self._load(
            _valid_row()
            + "\n"
            + _valid_row(
                date="2027-01-10",
                event="This trend is not configured",
                trend="Not a real trend",
                source_url="https://example.com/bad",
            )
        )
        self.assertEqual([entry["event"] for entry in loaded.entries], ["A valid dated event stays"])
        self.assertEqual(loaded.dropped[0].index, 2)
        self.assertIn("not a current_trends name", logs.output[0])
        self.assertIn("This trend is not configured", logs.output[0])

    def test_unparseable_date_is_dropped(self):
        loaded, logs = self._load(
            _valid_row(date="2027-02-31", event="Impossible day is dropped")
        )
        self.assertEqual(loaded.entries, [])
        self.assertIn("date must be YYYY-MM-DD", logs.output[0])

    def test_precision_outside_the_enum_is_dropped(self):
        loaded, logs = self._load(
            _valid_row(date_precision="week", event="A week is not a precision")
        )
        self.assertEqual(loaded.entries, [])
        self.assertIn("date_precision must be day, month, or quarter", logs.output[0])

    def test_event_over_fifteen_words_is_dropped_and_fifteen_is_kept(self):
        fifteen = " ".join(f"w{i}" for i in range(1, 16))
        sixteen = " ".join(f"w{i}" for i in range(1, 17))
        loaded, logs = self._load(
            _valid_row(event=fifteen)
            + "\n"
            + _valid_row(date="2027-01-10", event=sixteen, source_url="https://example.com/long")
        )
        self.assertEqual([entry["event"] for entry in loaded.entries], [fifteen])
        self.assertIn("at most 15 words", logs.output[0])

    def test_missing_source_url_is_dropped(self):
        loaded, logs = self._load(_valid_row(source_url=None))
        self.assertEqual(loaded.entries, [])
        self.assertIn("source_url must be present", logs.output[0])

    def test_malformed_source_url_is_dropped(self):
        loaded, logs = self._load(_valid_row(source_url="not a url"))
        self.assertEqual(loaded.entries, [])
        self.assertIn("source_url must be an http(s) URL", logs.output[0])

    def test_invalid_rows_do_not_raise(self):
        loaded, _logs = self._load(
            _valid_row(trend="Missing trend", event="Bad row")
            + "\n"
            + _valid_row(date="2027-04-01", event="Good row", source_url="https://example.com/good")
        )
        self.assertEqual([entry["event"] for entry in loaded.entries], ["Good row"])

    def test_region_free_text_is_kept(self):
        path = self._write(
            "calendar:\n" + _valid_row(region="LatAm") + "\n"
        )
        with self.assertNoLogs(LOGGER, level="WARNING"):
            loaded = load_calendar(path)
        self.assertEqual(loaded.entries[0]["region"], "LatAm")

    def test_file_without_a_calendar_list_raises(self):
        path = self._write("entries: []\n")
        with self.assertRaises(CalendarError):
            load_calendar(path)


class TestUpcomingRules(unittest.TestCase):
    def test_window_includes_overlaps_and_ignores_the_past(self):
        chosen = upcoming(
            FRIDAY,
            entries=[
                _entry(date="2027-01-07", event="Day before"),
                _entry(date="2027-01-08", event="Publication day"),
                _entry(date=WINDOW_END.isoformat(), event="Last day"),
                _entry(date=(WINDOW_END + timedelta(days=1)).isoformat(), event="Day after"),
                _entry(
                    date="2027-01-01",
                    date_precision="quarter",
                    confirmed=False,
                    event="Quarter still open",
                ),
                _entry(
                    date="2026-10-01",
                    date_precision="quarter",
                    confirmed=False,
                    event="Quarter already over",
                ),
                _entry(
                    date="2027-01-01",
                    date_precision="month",
                    confirmed=False,
                    event="January still overlaps",
                ),
                _entry(
                    date="2026-12-01",
                    date_precision="month",
                    confirmed=False,
                    event="December has ended",
                ),
            ],
        )
        self.assertEqual(
            [entry["event"] for entry in chosen],
            [
                "Publication day",
                "Last day",
                "Quarter still open",
                "January still overlaps",
            ],
        )

    def test_confirmed_entries_lead_then_dates_ascend(self):
        chosen = upcoming(
            FRIDAY,
            entries=[
                _entry(date="2027-01-10", confirmed=False, event="Same-day draft"),
                _entry(date="2027-01-12", confirmed=True, event="Later firm"),
                _entry(date="2027-01-10", confirmed=True, event="Same-day firm"),
                _entry(date="2027-01-09", confirmed=False, event="Earlier draft"),
            ],
        )
        self.assertEqual(
            [entry["event"] for entry in chosen],
            ["Same-day firm", "Later firm", "Earlier draft", "Same-day draft"],
        )

    def test_at_most_four_and_in_window_entries_win_the_slots(self):
        rows = [
            _entry(date=f"2027-01-{day:02d}", event=f"Day {day}")
            for day in (9, 10, 11, 12, 13)
        ]
        rows.append(_entry(date="2027-06-01", event="Beyond"))
        chosen = upcoming(FRIDAY, entries=rows)
        self.assertEqual(
            [entry["event"] for entry in chosen],
            ["Day 9", "Day 10", "Day 11", "Day 12"],
        )

    def test_short_window_fills_from_the_next_dated_entries(self):
        rows = [
            _entry(date="2027-01-09", confirmed=True, event="In window"),
            _entry(date="2027-03-01", confirmed=False, event="Near draft"),
            _entry(date="2027-06-01", confirmed=True, event="Far firm"),
        ]
        one_filler = upcoming(FRIDAY, limit=2, entries=rows)
        self.assertEqual(
            [entry["event"] for entry in one_filler],
            ["In window", "Near draft"],
        )

        both_fillers = upcoming(FRIDAY, limit=3, entries=rows)
        self.assertEqual(
            [entry["event"] for entry in both_fillers],
            ["In window", "Far firm", "Near draft"],
        )

        unconfirmed_inside = upcoming(
            FRIDAY,
            limit=1,
            entries=[
                _entry(date="2027-01-20", confirmed=False, event="Draft inside"),
                _entry(date="2027-06-01", confirmed=True, event="Firm later"),
            ],
        )
        self.assertEqual([entry["event"] for entry in unconfirmed_inside], ["Draft inside"])

    def test_short_list_is_not_padded(self):
        chosen = upcoming(
            FRIDAY,
            entries=[
                _entry(date="2027-01-04", event="Already past"),
                _entry(date="2027-03-01", event="Only later date"),
            ],
        )
        self.assertEqual([entry["event"] for entry in chosen], ["Only later date"])

    def test_display_forms_and_unconfirmed_labels(self):
        self.assertEqual(display_date(date(2027, 1, 4), "day"), "4 Jan 2027")
        self.assertEqual(display_date(date(2027, 5, 1), "month"), "May 2027")
        self.assertEqual(display_date(date(2027, 7, 1), "quarter"), "Q3 2027")
        self.assertEqual(status_label("day", False), "planned")
        self.assertEqual(status_label("month", False), "expected")
        self.assertEqual(status_label("quarter", False), "expected")
        self.assertIsNone(status_label("day", True))

        chosen = upcoming(
            FRIDAY,
            entries=[
                _entry(date="2027-01-09", event="Firm day"),
                _entry(date="2027-05-01", date_precision="month", confirmed=False, event="Loose month"),
                _entry(
                    date="2027-01-01",
                    date_precision="quarter",
                    confirmed=False,
                    event="Loose quarter",
                ),
                _entry(date="2027-12-31", confirmed=False, event="Loose day"),
            ],
        )
        by_event = {entry["event"]: entry for entry in chosen}
        self.assertEqual(by_event["Firm day"]["display_date"], "9 Jan 2027")
        self.assertIsNone(by_event["Firm day"]["label"])
        self.assertEqual(by_event["Loose month"]["display_date"], "May 2027")
        self.assertEqual(by_event["Loose month"]["label"], "expected")
        self.assertEqual(by_event["Loose quarter"]["display_date"], "Q1 2027")
        self.assertEqual(by_event["Loose quarter"]["label"], "expected")
        self.assertEqual(by_event["Loose day"]["display_date"], "31 Dec 2027")
        self.assertEqual(by_event["Loose day"]["label"], "planned")

    def test_confirmed_only_skips_drafts_before_filling(self):
        chosen = upcoming(FRIDAY, confirmed_only=True)
        self.assertEqual(len(chosen), 4)
        self.assertTrue(all(entry["confirmed"] for entry in chosen))
        self.assertEqual(
            [entry["date"] for entry in chosen],
            ["2027-01-09", "2027-01-18", "2027-02-01", "2027-03-01"],
        )

    def test_as_of_accepts_a_datetime_and_an_iso_string(self):
        rows = [_entry(date="2027-01-09", event="Only event")]
        from_datetime = upcoming(datetime(2027, 1, 8, 18, 30), entries=rows)
        from_string = upcoming("2027-01-08", entries=rows)
        self.assertEqual(from_datetime, from_string)
        self.assertEqual(from_string[0]["event"], "Only event")


if __name__ == "__main__":
    unittest.main()
