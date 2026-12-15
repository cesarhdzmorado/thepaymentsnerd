import copy
import io
import json
import os
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from datetime import date, datetime, timezone
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
from urllib.parse import urlparse

from ai.scripts.cleanup_verification_notes import (
    ALLOWED_DATES,
    backup_file_path,
    cleanup,
    count_removed_lines,
    main,
    restore,
)
from ai.src.tools import sanitize_published_newsletter
import ai.scripts.cleanup_verification_notes as cleanup_module


DBS = (
    "Launches tokenized physical gold from one gram; "
    "details require primary-source verification."
)
DBS_CLEAN = "Launches tokenized physical gold from one gram."
DTCC = (
    "Announce planned 2027 onchain proxy voting for tokenized equities; "
    "feed-only verification."
)
CALLER = "Extends in-app caller verification to all 26 operating markets."
REVOLUT = "Receives New Zealand banking licence; operational launch scope remains unverified."
SYNCTERA = (
    "Raises $24.5 million for embedded-banking infrastructure; "
    "detailed financing terms remain unverified."
)
BILL = "WSJ reports approximately $6 billion acquisition involving TPG and Corpay; completion unverified."
THUNES = (
    "Agrees to acquire Januar for stablecoin–fiat interoperability; "
    "original announcement date requires verification."
)
DEUTSCHE = "Received unconditional EU clearance for its planned Allfunds acquisition; completion unconfirmed."

FAKE_URL = "https://cleanup-test.invalid"
FAKE_KEY = "unit-test-only"
WHEN = datetime(2026, 12, 15, 20, 17, 30, tzinfo=timezone.utc)


def edition(row_id, publication_date, description, company="Example", extra_hot=None):
    hot = [{
        "company": company,
        "description": description,
        "source_url": "https://example.invalid/story",
    }]
    if extra_hot:
        hot.extend(extra_hot)
    return {
        "id": row_id,
        "publication_date": publication_date,
        "content": {
            "news": [{
                "title": "Deutsche Börse clears a real acquisition",
                "body": "The deal was cleared by the regulator.",
            }],
            "perspective": "Settlement design is the thread.",
            "curiosity": {"text": "In 1974, ACH rules began carrying remittance data."},
            "whats_hot": hot,
        },
    }


def fixture_rows():
    return [
        edition("id-1104", "2026-11-04", REVOLUT, "Revolut"),
        edition("id-1110", "2026-11-10", SYNCTERA, "Synctera"),
        edition("id-1120", "2026-11-20", CALLER, "Glia"),
        edition("id-1207", date(2026, 12, 7), THUNES, "Thunes"),
        edition(
            "id-1208",
            "2026-12-08",
            DBS,
            "DBS",
            extra_hot=[{
                "company": "DTCC / Broadridge",
                "description": DTCC,
                "source_url": "https://example.invalid/dtcc",
            }, {
                "company": "Glia",
                "description": CALLER,
                "source_url": "https://example.invalid/glia",
            }],
        ),
        edition("id-outsider", date(2026, 1, 1), BILL, "BILL"),
        {
            "id": "id-bad-content",
            "publication_date": "2026-11-29",
            "content": DEUTSCHE,
        },
    ]


class FakeSupabase:
    """In-memory stand-in. Select returns every row unless honor_filter is set."""

    def __init__(self, rows, *, honor_filter=False, before_update=None):
        self.rows = copy.deepcopy(rows)
        self.honor_filter = honor_filter
        self.before_update = before_update
        self.calls = []

    def table(self, name):
        self.calls.append(("table", name))
        if name != "newsletters":
            raise AssertionError(name)
        return FakeQuery(self, name)


class FakeQuery:
    def __init__(self, client, table):
        self.client = client
        self.table = table
        self.operation = None
        self.payload = None
        self.filters = []

    def select(self, columns):
        self.operation = "select"
        self.client.calls.append(("select", columns))
        return self

    def update(self, payload):
        self.operation = "update"
        self.payload = payload
        self.client.calls.append(("update", payload))
        if set(payload) != {"content"}:
            raise AssertionError(sorted(payload))
        return self

    def in_(self, column, values):
        listed = list(values)
        self.filters.append(("in", column, listed))
        self.client.calls.append(("in", column, listed))
        return self

    def eq(self, column, value):
        self.filters.append(("eq", column, value))
        self.client.calls.append(("eq", column, value))
        if column != "id":
            raise AssertionError(column)
        return self

    def execute(self):
        self.client.calls.append(("execute", self.operation))
        if self.operation == "select":
            rows = copy.deepcopy(self.client.rows)
            if self.client.honor_filter:
                allowed = None
                for kind, column, values in self.filters:
                    if kind == "in" and column == "publication_date":
                        allowed = {str(value) for value in values}
                if allowed is not None:
                    rows = [
                        row for row in rows
                        if str(row.get("publication_date"))[:10] in allowed
                    ]
            return SimpleNamespace(data=rows)
        if self.operation == "update":
            if self.client.before_update:
                self.client.before_update(self.payload)
            eq = {column: value for kind, column, value in self.filters if kind == "eq"}
            matched = False
            for row in self.client.rows:
                if str(row.get("id")) == str(eq.get("id")):
                    row["content"] = copy.deepcopy(self.payload["content"])
                    matched = True
            if not matched:
                raise AssertionError(f"no row {eq.get('id')}")
            return SimpleNamespace(data=[])
        raise AssertionError(self.operation)


def call_names(client):
    return [call[0] for call in client.calls]


def row_by_id(client, row_id):
    for row in client.rows:
        if row["id"] == row_id:
            return row
    raise KeyError(row_id)


class CleanupVerificationNotesTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.backup_dir = Path(self.tmp.name)
        self.originals = fixture_rows()

    def test_allowlist_is_the_six_leaked_editions(self):
        self.assertEqual(
            ALLOWED_DATES,
            {
                "2026-11-04",
                "2026-11-10",
                "2026-11-20",
                "2026-11-29",
                "2026-12-07",
                "2026-12-08",
            },
        )
        source = Path(cleanup_module.__file__).read_text(encoding="utf-8")
        self.assertIn("from ai.src.tools import sanitize_published_newsletter", source)
        self.assertNotIn("def sanitize_published_newsletter", source)
        self.assertNotIn("def strip_internal_notes", source)
        self.assertNotIn("load_dotenv", source)
        self.assertIs(
            cleanup_module.sanitize_published_newsletter,
            sanitize_published_newsletter,
        )

    def test_dry_run_never_calls_update(self):
        client = FakeSupabase(self.originals)
        snapshot = copy.deepcopy(client.rows)
        with redirect_stdout(io.StringIO()) as stdout:
            result = cleanup(client, apply=False, backup_dir=self.backup_dir, now=WHEN)

        self.assertNotIn("update", call_names(client))
        self.assertNotIn("eq", call_names(client))
        self.assertEqual(client.rows, snapshot)
        self.assertEqual(list(self.backup_dir.iterdir()), [])
        self.assertEqual(result.updated_ids, [])
        self.assertIsNone(result.backup_path)
        self.assertIn("Dry run: no updates were sent.", result.text)
        self.assertIn("=== 2026-12-08 ===", result.text)
        removed_lines = [line for line in result.text.splitlines() if line.startswith("-") and not line.startswith("---")]
        added_lines = [line for line in result.text.splitlines() if line.startswith("+") and not line.startswith("+++")]
        self.assertTrue(any(DBS in line for line in removed_lines))
        self.assertTrue(any(DBS_CLEAN in line for line in added_lines))
        self.assertTrue(any("feed-only verification" in line for line in removed_lines))
        self.assertFalse(any("caller verification" in line for line in removed_lines))
        self.assertEqual(stdout.getvalue(), result.text)
        removed = {
            edition.date: edition.removed_lines
            for edition in result.editions
            if edition.status == "changed"
        }
        self.assertGreater(removed["2026-12-08"], 0)
        self.assertGreater(removed["2026-11-04"], 0)
        unchanged = next(edition for edition in result.editions if edition.date == "2026-11-20")
        self.assertEqual(unchanged.status, "unchanged")
        self.assertEqual(unchanged.removed_lines, 0)
        self.assertIn("2026-11-20: 0 lines removed", result.text)
        self.assertIn("2026-11-29: not found", result.text)
        for edition in result.editions:
            if edition.diff:
                self.assertEqual(edition.removed_lines, count_removed_lines(edition.diff))
        queried = next(call for call in client.calls if call[0] == "in")
        self.assertEqual(queried[1], "publication_date")
        self.assertEqual(set(queried[2]), ALLOWED_DATES)
        selected = next(call for call in client.calls if call[0] == "select")
        self.assertIn("id", selected[1])
        self.assertIn("publication_date", selected[1])
        self.assertIn("content", selected[1])

    def test_apply_writes_the_backup_before_updating(self):
        seen = {}

        def before_update(payload):
            if seen:
                return
            backup = backup_file_path(self.backup_dir, WHEN)
            self.assertTrue(backup.is_file())
            saved = json.loads(backup.read_text(encoding="utf-8"))
            by_id = {item["id"]: item for item in saved}
            self.assertIn("primary-source verification", backup.read_text(encoding="utf-8"))
            self.assertIn("Börse", backup.read_text(encoding="utf-8"))
            self.assertNotIn("\\u00f6", backup.read_text(encoding="utf-8"))
            original = next(row for row in self.originals if row["id"] == "id-1208")
            self.assertEqual(by_id["id-1208"]["date"], "2026-12-08")
            self.assertEqual(by_id["id-1208"]["content"], original["content"])
            self.assertNotIn("id-1120", by_id)
            self.assertNotIn("id-outsider", by_id)
            self.assertEqual(
                row_by_id_list(self.originals, "id-1208")["content"],
                row_by_id_from_store(seen_client, "id-1208")["content"],
            )
            seen["backup"] = saved

        seen_client = FakeSupabase(self.originals, before_update=before_update)
        with redirect_stdout(io.StringIO()):
            result = cleanup(seen_client, apply=True, backup_dir=self.backup_dir, now=WHEN)

        self.assertTrue(seen)
        self.assertEqual(result.backup_path, backup_file_path(self.backup_dir, WHEN))
        self.assertIn(f"Wrote backup: {result.backup_path}", result.text)
        self.assertIn("Apply finished.", result.text)
        self.assertNotIn("id-1120", result.updated_ids)
        self.assertNotIn("id-outsider", result.updated_ids)
        self.assertIn("id-1208", result.updated_ids)
        stored = row_by_id(seen_client, "id-1208")["content"]
        self.assertEqual(stored["whats_hot"][0]["description"], DBS_CLEAN)
        self.assertEqual(stored["whats_hot"][2]["description"], CALLER)
        self.assertEqual(row_by_id(seen_client, "id-outsider")["content"]["whats_hot"][0]["description"], BILL)
        updates = [call for call in seen_client.calls if call[0] == "update"]
        self.assertGreaterEqual(len(updates), 1)
        for call in updates:
            self.assertEqual(set(call[1]), {"content"})

    def test_apply_aborts_when_the_backup_cannot_be_written(self):
        client = FakeSupabase(self.originals)
        snapshot = copy.deepcopy(client.rows)
        missing = self.backup_dir / "missing-parent"
        stderr = io.StringIO()
        with redirect_stdout(io.StringIO()), redirect_stderr(stderr):
            with self.assertRaises(SystemExit) as caught:
                cleanup(client, apply=True, backup_dir=missing, now=WHEN)
        self.assertEqual(caught.exception.code, 1)
        self.assertIn("Aborting", stderr.getvalue())
        self.assertNotIn("update", call_names(client))
        self.assertEqual(client.rows, snapshot)
        self.assertEqual(list(self.backup_dir.rglob("*.json")), [])

    def test_dates_outside_the_allowlist_are_never_touched(self):
        client = FakeSupabase(self.originals)
        snapshot = copy.deepcopy(client.rows)
        with self.assertRaises(ValueError) as caught:
            cleanup(client, apply=True, dates=["2026-12-08", "2026-01-01"], backup_dir=self.backup_dir)
        self.assertIn("2026-01-01", str(caught.exception))
        self.assertEqual(client.calls, [])
        self.assertEqual(client.rows, snapshot)

        limited = FakeSupabase(self.originals)
        with redirect_stdout(io.StringIO()):
            result = cleanup(
                limited,
                apply=True,
                dates=["2026-12-08"],
                backup_dir=self.backup_dir,
                now=WHEN,
            )
        self.assertEqual(result.updated_ids, ["id-1208"])
        self.assertEqual(
            row_by_id(limited, "id-1104")["content"],
            row_by_id_list(self.originals, "id-1104")["content"],
        )
        self.assertEqual(
            row_by_id(limited, "id-outsider")["content"]["whats_hot"][0]["description"],
            BILL,
        )
        queried = [call for call in limited.calls if call[0] == "in"]
        self.assertEqual(queried, [("in", "publication_date", ["2026-12-08"])])
        for kind, column, value in (call for call in limited.calls if call[0] == "eq"):
            self.assertEqual(column, "id")
            self.assertEqual(value, "id-1208")

    def test_output_matches_the_publisher_stripper(self):
        client = FakeSupabase(self.originals)
        originals = {row["id"]: copy.deepcopy(row["content"]) for row in self.originals if isinstance(row["content"], dict)}
        with redirect_stdout(io.StringIO()):
            cleanup(client, apply=True, backup_dir=self.backup_dir, now=WHEN)

        for row_id, original in originals.items():
            if row_id == "id-outsider":
                self.assertEqual(row_by_id(client, row_id)["content"], original)
                continue
            expected = sanitize_published_newsletter(copy.deepcopy(original))
            self.assertEqual(row_by_id(client, row_id)["content"], expected)
        self.assertEqual(row_by_id(client, "id-1208")["content"]["whats_hot"][0]["description"], DBS_CLEAN)
        self.assertNotIn("unverified", row_by_id(client, "id-1104")["content"]["whats_hot"][0]["description"])
        self.assertEqual(row_by_id(client, "id-1120")["content"]["whats_hot"][0]["description"], CALLER)
        self.assertEqual(row_by_id(client, "id-bad-content")["content"], DEUTSCHE)

    def test_second_run_reports_no_changes(self):
        client = FakeSupabase(self.originals)
        with redirect_stdout(io.StringIO()):
            first = cleanup(client, apply=True, backup_dir=self.backup_dir, now=WHEN)
        self.assertGreaterEqual(len(first.updated_ids), 1)
        client.calls.clear()
        later = WHEN.replace(minute=18)
        with redirect_stdout(io.StringIO()) as stdout:
            second = cleanup(client, apply=True, backup_dir=self.backup_dir, now=later)
        self.assertNotIn("update", call_names(client))
        self.assertEqual(second.updated_ids, [])
        self.assertIsNone(second.backup_path)
        self.assertFalse(backup_file_path(self.backup_dir, later).exists())
        self.assertIn("No content changes.", second.text)
        self.assertIn("2026-12-08: 0 lines removed", second.text)
        self.assertNotIn("primary-source verification", stdout.getvalue())
        self.assertNotIn("feed-only verification", stdout.getvalue())
        with redirect_stdout(io.StringIO()):
            third = cleanup(client, apply=False, backup_dir=self.backup_dir, now=later)
        self.assertIn("No content changes.", third.text)
        self.assertNotIn("update", call_names(client))

    def test_restore_writes_only_allowlisted_rows_and_only_with_apply(self):
        client = FakeSupabase(self.originals)
        with redirect_stdout(io.StringIO()):
            cleanup(client, apply=True, backup_dir=self.backup_dir, now=WHEN)
        backup = backup_file_path(self.backup_dir, WHEN)
        saved = json.loads(backup.read_text(encoding="utf-8"))
        saved.append({
            "id": "id-1208",
            "date": "2026-01-01",
            "content": {"news": [], "whats_hot": [{"description": BILL}]},
        })
        saved.append({
            "id": "id-outsider",
            "date": "2026-01-01",
            "content": {"news": [], "whats_hot": [{"description": "replaced outsider"}]},
        })
        restore_path = self.backup_dir / "restore.json"
        restore_path.write_text(json.dumps(saved), encoding="utf-8")
        outsider_before = copy.deepcopy(row_by_id(client, "id-outsider")["content"])
        client.calls.clear()

        with redirect_stdout(io.StringIO()) as stdout:
            preview = restore(client, restore_path, apply=False)
        self.assertNotIn("update", call_names(client))
        self.assertIn("Dry run: no updates were sent.", preview.text)
        self.assertIn("Ignoring 2026-01-01 (outside the allowlist).", stdout.getvalue())
        self.assertEqual(row_by_id(client, "id-1208")["content"]["whats_hot"][0]["description"], DBS_CLEAN)

        client.calls.clear()
        with redirect_stdout(io.StringIO()):
            applied = restore(client, restore_path, apply=True)
        self.assertIn("id-1208", applied.updated_ids)
        self.assertNotIn("id-outsider", applied.updated_ids)
        self.assertEqual(
            row_by_id(client, "id-1208")["content"]["whats_hot"][0]["description"],
            DBS,
        )
        self.assertEqual(row_by_id(client, "id-outsider")["content"], outsider_before)
        client.calls.clear()
        with redirect_stdout(io.StringIO()) as again:
            second = restore(client, restore_path, apply=True)
        self.assertEqual(second.updated_ids, [])
        self.assertIn("No content changes.", again.getvalue())
        self.assertNotIn("update", call_names(client))

    def test_main_prints_the_project_host_before_connecting(self):
        stdout = io.StringIO()
        seen = {}

        def fake_connect(url, key):
            seen["stdout"] = stdout.getvalue()
            seen["host"] = urlparse(url).hostname
            seen["key"] = key
            return FakeSupabase([])

        with patch.object(cleanup_module, "connect", fake_connect):
            with patch.dict(os.environ, {
                "NEXT_PUBLIC_SUPABASE_URL": FAKE_URL,
                "SUPABASE_SERVICE_ROLE_KEY": FAKE_KEY,
            }):
                with redirect_stdout(stdout):
                    code = main([])
        self.assertEqual(code, 0)
        self.assertEqual(seen["host"], "cleanup-test.invalid")
        self.assertEqual(seen["key"], FAKE_KEY)
        self.assertIn("Supabase project host: cleanup-test.invalid", seen["stdout"])
        self.assertNotIn(FAKE_KEY, seen["stdout"])
        self.assertNotIn(FAKE_KEY, stdout.getvalue())

    def test_main_rejects_other_dates_and_missing_credentials_without_connecting(self):
        def fail_connect(url, key):
            raise AssertionError("connect should not be called")

        with patch.object(cleanup_module, "connect", fail_connect):
            with patch.dict(os.environ, {
                "NEXT_PUBLIC_SUPABASE_URL": FAKE_URL,
                "SUPABASE_SERVICE_ROLE_KEY": FAKE_KEY,
            }):
                stderr = io.StringIO()
                with redirect_stderr(stderr):
                    code = main(["--date", "2026-01-15"])
        self.assertEqual(code, 2)
        self.assertIn("2026-01-15", stderr.getvalue())

        stdout = io.StringIO()
        with patch.object(cleanup_module, "connect", fail_connect):
            with patch.dict(os.environ, {
                "NEXT_PUBLIC_SUPABASE_URL": FAKE_URL,
                "SUPABASE_SERVICE_ROLE_KEY": "",
            }):
                with redirect_stdout(stdout), redirect_stderr(io.StringIO()):
                    code = main([])
        self.assertEqual(code, 2)
        self.assertIn("Supabase project host: cleanup-test.invalid", stdout.getvalue())
        self.assertNotIn(FAKE_KEY, stdout.getvalue())


def row_by_id_list(rows, row_id):
    for row in rows:
        if row["id"] == row_id:
            return row
    raise KeyError(row_id)


def row_by_id_from_store(client, row_id):
    return row_by_id(client, row_id)


if __name__ == "__main__":
    unittest.main()
