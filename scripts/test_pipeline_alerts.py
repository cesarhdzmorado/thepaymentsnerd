"""Unit tests for daily-pipeline failure alerts, the single retry, and the presence check."""

import json
import os
import tempfile
import unittest
from datetime import datetime
from pathlib import Path
from unittest import mock
from zoneinfo import ZoneInfo

import pipeline_alerts as alerts

ROOT = Path(__file__).resolve().parents[1]
LONDON = ZoneInfo("Europe/London")


def classify(**overrides):
    values = {
        "generate_outcome": "success",
        "commit_outcome": "success",
        "changes_committed": "true",
        "sync_outcome": "success",
        "email_outcome": "success",
        "is_weekend": "false",
        "attempt_raw": "1",
        "on_main": True,
        "job_cancelled": False,
    }
    values.update(overrides)
    return alerts.classify_daily_run(**values)


class SummaryTests(unittest.TestCase):
    def test_december_generation_failure_is_not_reported_as_no_changes(self):
        # 9 Dec and 15 Dec: generation exited 1, the commit step never ran,
        # and the summary still said the identical newsletter was not an error.
        result = classify(
            generate_outcome="failure",
            commit_outcome="skipped",
            changes_committed="",
            sync_outcome="skipped",
            email_outcome="skipped",
            is_weekend="",
        )

        self.assertEqual(result.exit_code, 1)
        self.assertEqual(result.verdict, "failure")
        self.assertIn("FAILED: Newsletter generation failed.", result.log)
        self.assertNotIn("not an error", result.log)
        self.assertNotIn("NO CHANGES", result.log)
        self.assertTrue(result.alert)
        self.assertTrue(result.should_retry)
        self.assertFalse(result.note_recovery)

    def test_identical_newsletter_is_still_a_successful_no_change(self):
        result = classify(
            generate_outcome="success",
            commit_outcome="success",
            changes_committed="false",
            sync_outcome="skipped",
            email_outcome="skipped",
        )

        self.assertEqual(result.exit_code, 0)
        self.assertEqual(result.verdict, "no_changes")
        self.assertIn("This is not an error", result.reason)
        self.assertFalse(result.alert)
        self.assertFalse(result.should_retry)

    def test_skipped_sync_after_a_real_generation_is_not_a_failure(self):
        result = classify(
            changes_committed="false",
            sync_outcome="skipped",
            email_outcome="skipped",
        )
        self.assertEqual(result.exit_code, 0)
        self.assertEqual(result.verdict, "no_changes")

    def test_generation_skipped_because_an_earlier_step_failed(self):
        result = classify(
            generate_outcome="skipped",
            commit_outcome="skipped",
            changes_committed="",
            sync_outcome="skipped",
            email_outcome="skipped",
        )
        self.assertEqual(result.exit_code, 1)
        self.assertIn("did not run", result.reason)
        self.assertNotIn("not an error", result.log)
        self.assertFalse(result.should_retry)
        self.assertTrue(result.alert)

    def test_commit_sync_and_email_failures_are_named(self):
        commit = classify(commit_outcome="failure", changes_committed="", sync_outcome="skipped", email_outcome="skipped")
        sync = classify(sync_outcome="failure", email_outcome="skipped")
        email = classify(email_outcome="failure")

        self.assertIn("Committing the newsletter failed", commit.reason)
        self.assertIn("Supabase sync failed", sync.reason)
        self.assertIn("Email delivery failed", email.reason)
        deploy_hook = classify(
            deploy_hook_outcome="failure",
            deploy_check_outcome="skipped",
            email_outcome="skipped",
        )
        deploy_check = classify(
            deploy_hook_outcome="success",
            deploy_check_outcome="failure",
            email_outcome="skipped",
        )
        self.assertIn("deploy hook rejected", deploy_hook.reason)
        self.assertIn("today's edition", deploy_check.reason)
        self.assertFalse(deploy_hook.should_retry)
        self.assertFalse(deploy_check.should_retry)
        self.assertEqual(deploy_hook.exit_code, 1)
        self.assertEqual(deploy_check.exit_code, 1)
        for result in (commit, sync, email, deploy_hook, deploy_check):
            self.assertEqual(result.exit_code, 1)
            self.assertFalse(result.should_retry)
            self.assertNotIn("not an error", result.log)

    def test_a_later_step_failure_is_not_a_successful_publish(self):
        # npm ci, evidence encryption, or another untracked step can fail after
        # generation. Sync and email are then skipped, which used to look green.
        installed = classify(
            changes_committed="true",
            sync_outcome="skipped",
            deploy_hook_outcome="skipped",
            deploy_check_outcome="skipped",
            email_outcome="skipped",
            job_failed=True,
        )
        encrypted = classify(
            commit_outcome="skipped",
            changes_committed="",
            sync_outcome="skipped",
            email_outcome="skipped",
            job_failed=True,
        )
        for result in (installed, encrypted):
            self.assertEqual(result.exit_code, 1)
            self.assertEqual(result.verdict, "failure")
            self.assertTrue(result.alert)
            self.assertFalse(result.should_retry)
            self.assertNotIn("not an error", result.log)
            self.assertNotIn("COMPLETE SUCCESS", result.log)

    def test_no_change_stays_green_when_the_job_itself_succeeded(self):
        result = classify(
            changes_committed="false",
            sync_outcome="skipped",
            email_outcome="skipped",
            job_failed=False,
        )
        self.assertEqual(result.exit_code, 0)
        self.assertEqual(result.verdict, "no_changes")

    def test_weekend_without_a_new_commit_stays_green(self):
        result = classify(
            changes_committed="false",
            sync_outcome="skipped",
            email_outcome="skipped",
            is_weekend="true",
        )
        self.assertEqual(result.exit_code, 0)
        self.assertEqual(result.verdict, "weekend")
        self.assertFalse(result.alert)

    def test_cancellation_does_not_alert_or_retry(self):
        result = classify(
            generate_outcome="skipped",
            commit_outcome="skipped",
            changes_committed="",
            sync_outcome="skipped",
            email_outcome="skipped",
            job_cancelled=True,
        )
        self.assertEqual(result.exit_code, 0)
        self.assertEqual(result.verdict, "cancelled")
        self.assertFalse(result.alert)
        self.assertFalse(result.should_retry)

    def test_branch_runs_fail_the_summary_without_paging_or_retrying(self):
        result = classify(
            generate_outcome="failure",
            commit_outcome="skipped",
            changes_committed="",
            sync_outcome="skipped",
            email_outcome="skipped",
            on_main=False,
        )
        self.assertEqual(result.exit_code, 1)
        self.assertFalse(result.alert)
        self.assertFalse(result.should_retry)

    def test_second_attempt_does_not_schedule_a_third_run(self):
        result = classify(
            generate_outcome="failure",
            commit_outcome="skipped",
            changes_committed="",
            sync_outcome="skipped",
            email_outcome="skipped",
            attempt_raw="2",
        )
        self.assertTrue(result.alert)
        self.assertFalse(result.should_retry)
        self.assertIsNone(alerts.next_retry_attempt(2, "failure"))
        self.assertIsNone(alerts.next_retry_attempt(3, "failure"))

    def test_successful_retry_can_note_recovery_only_after_a_commit(self):
        published = classify(attempt_raw="2", email_outcome="success")
        unchanged = classify(
            attempt_raw="2",
            changes_committed="false",
            sync_outcome="skipped",
            email_outcome="skipped",
        )
        self.assertTrue(published.note_recovery)
        self.assertFalse(published.should_retry)
        self.assertFalse(unchanged.note_recovery)

    def test_retry_and_subscriber_send_cannot_describe_the_same_attempt(self):
        for outcome in ("success", "failure", "skipped", "cancelled"):
            for committed in ("true", "false", ""):
                result = classify(
                    generate_outcome=outcome,
                    changes_committed=committed,
                    commit_outcome="success" if outcome == "success" else "skipped",
                    sync_outcome="skipped",
                    email_outcome="skipped",
                )
                if result.should_retry:
                    self.assertEqual(outcome, "failure")
                    self.assertEqual(result.exit_code, 1)
                    self.assertNotEqual(result.verdict, "success")


class RetryPlanningTests(unittest.TestCase):
    def test_only_attempt_one_dispatches_attempt_two(self):
        command = alerts.plan_retry_dispatch("1", "failure", "main")
        self.assertEqual(
            command,
            ["gh", "workflow", "run", "generate_news.yml", "--ref", "main", "-f", "attempt=2"],
        )
        self.assertIsNone(alerts.plan_retry_dispatch("2", "failure", "main"))
        self.assertIsNone(alerts.plan_retry_dispatch("1", "success", "main"))
        self.assertIsNone(alerts.plan_retry_dispatch("1", "skipped", "main"))
        self.assertIsNone(alerts.plan_retry_dispatch("", "success", "main"))

    def test_blank_attempt_is_the_first_run(self):
        self.assertEqual(alerts.parse_attempt(None), 1)
        self.assertEqual(alerts.parse_attempt("  "), 1)
        self.assertEqual(alerts.parse_attempt("nope"), 1)
        self.assertEqual(alerts.next_retry_attempt(alerts.parse_attempt(None), "failure"), 2)

    def test_delay_is_fifteen_minutes(self):
        self.assertEqual(alerts.RETRY_DELAY_SECONDS, 900)

    def test_ref_must_be_a_branch_name(self):
        with self.assertRaises(ValueError):
            alerts.retry_dispatch_command("generate_news.yml", "refs/heads/main")


class PresenceScheduleTests(unittest.TestCase):
    def test_gmt_uses_the_0915_utc_cron(self):
        winter = datetime(2026, 12, 15, 9, 20, tzinfo=LONDON)
        self.assertEqual(winter.strftime("%z"), "+0000")
        self.assertEqual(alerts.expected_presence_cron(winter), "15 9 * * *")
        self.assertTrue(alerts.should_run_presence_check("schedule", "15 9 * * *", winter))
        self.assertFalse(alerts.should_run_presence_check("schedule", "15 8 * * *", winter))

    def test_bst_uses_the_0815_utc_cron(self):
        summer = datetime(2026, 7, 15, 9, 20, tzinfo=LONDON)
        self.assertEqual(summer.strftime("%z"), "+0100")
        self.assertEqual(alerts.expected_presence_cron(summer), "15 8 * * *")
        self.assertTrue(alerts.should_run_presence_check("schedule", "15 8 * * *", summer))
        self.assertFalse(alerts.should_run_presence_check("schedule", "15 9 * * *", summer))

    def test_manual_run_is_not_gated_by_the_clock(self):
        winter = datetime(2026, 12, 15, 18, 0, tzinfo=LONDON)
        self.assertTrue(alerts.should_run_presence_check("workflow_dispatch", "", winter))


class PublicationCheckTests(unittest.TestCase):
    def test_page_or_supabase_row_counts_as_published(self):
        self.assertTrue(
            alerts.issue_is_published(
                page_checked=True, page_ok=True, row_checked=False, row_present=False
            )
        )
        self.assertTrue(
            alerts.issue_is_published(
                page_checked=True, page_ok=False, row_checked=True, row_present=True
            )
        )
        self.assertFalse(
            alerts.issue_is_published(
                page_checked=True, page_ok=False, row_checked=True, row_present=False
            )
        )
        self.assertFalse(
            alerts.issue_is_published(
                page_checked=False, page_ok=False, row_checked=False, row_present=False
            )
        )

    def test_page_must_stay_on_the_issue_url(self):
        self.assertTrue(
            alerts.page_counts_as_published(
                "2026-12-14", 200, "https://www.thepaymentsnerd.co/issues/2026-12-14"
            )
        )
        self.assertFalse(
            alerts.page_counts_as_published("2026-12-14", 200, "https://www.thepaymentsnerd.co/")
        )
        self.assertFalse(
            alerts.page_counts_as_published("2026-12-09", 404, "https://www.thepaymentsnerd.co/issues/2026-12-09")
        )

    def test_supabase_empty_list_is_a_confirmed_miss(self):
        checked, present = alerts.supabase_row_state(200, "[]")
        self.assertTrue(checked)
        self.assertFalse(present)
        checked, present = alerts.supabase_row_state(200, '[{"publication_date":"2026-12-14"}]')
        self.assertTrue(present)
        checked, present = alerts.supabase_row_state(401, '{"message":"denied"}')
        self.assertFalse(checked)

    def test_in_progress_run_is_context_for_the_same_london_date(self):
        runs = [
            {
                "status": "in_progress",
                "createdAt": "2026-12-15T08:43:02Z",
                "url": "https://github.com/example/run/1",
            },
            {
                "status": "completed",
                "createdAt": "2026-12-15T08:43:02Z",
                "url": "https://github.com/example/run/2",
            },
            {
                "status": "queued",
                "createdAt": "2026-12-14T23:30:00Z",
                "url": "https://github.com/example/run/3",
            },
        ]
        active = alerts.active_runs_for_date(runs, "2026-12-15")
        self.assertEqual([run["url"] for run in active], ["https://github.com/example/run/1"])
        detail = alerts.presence_detail(
            london_date="2026-12-15",
            page_status=404,
            final_url="https://www.thepaymentsnerd.co/issues/2026-12-15",
            page_error="",
            row_checked=True,
            row_present=False,
            row_note="",
            active_runs=active,
            run_list_note="",
        )
        self.assertIn("https://github.com/example/run/1", detail)
        self.assertNotIn("htmlUrl", alerts.DAILY_RUN_JSON_FIELDS)
        self.assertIn("url", alerts.DAILY_RUN_JSON_FIELDS.split(","))


class AlertDeliveryTests(unittest.TestCase):
    def test_issue_dedupe_matches_the_exact_title_only(self):
        title = alerts.issue_title("2026-12-15")
        items = [
            {"number": 4, "title": "Pipeline alert: 2026-12-14"},
            {"number": 9, "title": title, "pull_request": {"url": "https://example.test"}},
            {"number": 12, "title": title},
        ]
        self.assertEqual(alerts.find_open_issue(items, title), 12)
        self.assertIsNone(alerts.find_open_issue(items, "Pipeline alert: 2026-12-09"))

    def test_upsert_comments_on_the_open_issue_for_that_day(self):
        calls = []

        def gh(method, path, payload, query):
            calls.append((method, path, payload, query))
            if method == "GET":
                return {"items": [{"number": 12, "title": "Pipeline alert: 2026-12-15"}]}
            return {}

        action, number = alerts.upsert_github_issue(
            "cesarhdzmorado/thepaymentsnerd",
            "Pipeline alert: 2026-12-15",
            "again",
            gh,
        )
        self.assertEqual((action, number), ("commented", 12))
        self.assertEqual(calls[-1][1], "repos/cesarhdzmorado/thepaymentsnerd/issues/12/comments")

    def test_upsert_creates_when_the_day_has_no_open_alert(self):
        def gh(method, path, payload, query):
            if method == "GET":
                return {"items": []}
            self.assertEqual(payload["title"], "Pipeline alert: 2026-12-15")
            return {"number": 20}

        action, number = alerts.upsert_github_issue(
            "cesarhdzmorado/thepaymentsnerd",
            "Pipeline alert: 2026-12-15",
            "first",
            gh,
        )
        self.assertEqual((action, number), ("created", 20))

    def test_email_reuses_the_newsletter_sender_and_does_not_hardcode_a_recipient(self):
        payload = alerts.resend_payload(
            "newsletter@thepaymentsnerd.co",
            "ops@example.com",
            "[alert] Daily Newsletter Pipeline (2026-12-15) - retry scheduled",
            "generation failed",
        )
        self.assertEqual(payload["from"], "The Payments Nerd <newsletter@thepaymentsnerd.co>")
        self.assertEqual(payload["to"], ["ops@example.com"])
        self.assertNotIn("cesar@", json.dumps(payload))

    def test_recipient_comes_from_the_secret_and_rejects_header_injection(self):
        with self.assertRaises(ValueError):
            alerts.format_recipient("ops@example.com\nBcc: x@y.z")
        with self.assertRaises(ValueError):
            alerts.format_from_address("not-an-email")

    def test_resend_errors_are_redacted(self):
        text = alerts.redact("failed for cesar@thepaymentsnerd.co Bearer re_secretvalue")
        self.assertNotIn("cesar@", text)
        self.assertNotIn("re_secretvalue", text)

    def test_notify_still_opens_the_issue_when_email_secrets_are_missing(self):
        created = {}

        def fake_upsert(repo, title, body, gh=None):
            created["title"] = title
            return "created", 7

        env = {
            "GITHUB_REPOSITORY": "cesarhdzmorado/thepaymentsnerd",
            "ALERT_DATE": "2026-12-15",
            "ALERT_WORKFLOW": "Daily Newsletter Pipeline",
            "ALERT_REASON": "FAILED: Newsletter generation failed.",
            "ALERT_RUN_URL": "https://github.com/cesarhdzmorado/thepaymentsnerd/actions/runs/1",
            "ALERT_ATTEMPT": "1",
            "ALERT_WILL_RETRY": "true",
        }
        with mock.patch.dict(os.environ, env, clear=True):
            with mock.patch.object(alerts, "upsert_github_issue", fake_upsert):
                with mock.patch.object(alerts, "send_resend_email") as send:
                    code = alerts.cmd_notify()
        self.assertEqual(code, 1)
        self.assertEqual(created["title"], "Pipeline alert: 2026-12-15")
        send.assert_not_called()

    def test_summary_command_writes_outputs_and_exits_non_zero(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "output.txt"
            env = {
                "GENERATE_OUTCOME": "failure",
                "COMMIT_OUTCOME": "skipped",
                "CHANGES_COMMITTED": "",
                "SYNC_OUTCOME": "skipped",
                "EMAIL_OUTCOME": "skipped",
                "IS_WEEKEND": "",
                "ATTEMPT": "1",
                "ON_MAIN": "true",
                "JOB_CANCELLED": "false",
                "GITHUB_OUTPUT": str(output),
                "RUN_SUMMARY_PATH": str(Path(directory) / "missing.txt"),
            }
            with mock.patch.dict(os.environ, env, clear=True):
                code = alerts.cmd_summary()
            written = output.read_text(encoding="utf-8")
        self.assertEqual(code, 1)
        self.assertIn("verdict=failure", written)
        self.assertIn("should_retry=true", written)
        self.assertIn("alert=true", written)
        self.assertIn("reason=FAILED: Newsletter generation failed.", written)


class WorkflowContractTests(unittest.TestCase):
    def test_daily_workflow_has_concurrency_one_retry_and_the_summary_script(self):
        text = (ROOT / ".github/workflows/generate_news.yml").read_text(encoding="utf-8")
        self.assertIn("group: daily-newsletter-pipeline-${{ github.ref }}", text)
        self.assertIn("cancel-in-progress: false", text)
        self.assertIn("pipeline_alerts.py summary", text)
        self.assertIn("pipeline_alerts.py notify", text)
        self.assertIn("pipeline_alerts.py dispatch-retry", text)
        self.assertIn("pipeline_alerts.py note-recovery", text)
        self.assertIn("inputs.attempt == '2'", text)
        self.assertIn(f"sleep {alerts.RETRY_DELAY_SECONDS}", text)
        self.assertIn("continue-on-error: true", text)
        self.assertIn("JOB_FAILED:", text)
        self.assertIn("npm ci", text)
        self.assertIn("curl --fail-with-body", text)
        self.assertIn("Wait for today's edition on production", text)
        self.assertNotIn("sleep 60", text)
        self.assertNotIn("This is not an error", text)

    def test_weekly_compiler_and_presence_check_alert_through_the_same_script(self):
        weekly = (ROOT / ".github/workflows/theme_compiler.yml").read_text(encoding="utf-8")
        presence = (ROOT / ".github/workflows/newsletter_presence.yml").read_text(encoding="utf-8")
        self.assertIn("issues: write", weekly)
        self.assertIn("pipeline_alerts.py notify", weekly)
        self.assertIn('- cron: "15 8 * * *"', presence)
        self.assertIn('- cron: "15 9 * * *"', presence)
        self.assertIn("pipeline_alerts.py presence-check", presence)
        self.assertIn("issues: write", presence)


if __name__ == "__main__":
    unittest.main()
