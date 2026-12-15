#!/usr/bin/env python3
"""Alerts, one generation retry, and the London publication check.

The daily workflow calls ``summary`` after every run. A failed generation used
to fall through to the "no changes" message because the commit step had been
skipped. ``summary`` treats that case as a failure.

A generation failure on ``main`` schedules exactly one follow-up run, and that
follow-up is always attempt 2. Attempt 2 never dispatches another run.

Subscriber email is not involved in the retry. The send step runs only after a
successful commit, which does not happen when generation fails. The daily send
endpoint is also idempotent per publication date.
"""

from __future__ import annotations

import json
import os
import re
import subprocess
import sys
import urllib.error
import urllib.request
from dataclasses import dataclass
from datetime import datetime
from typing import Callable, Mapping
from zoneinfo import ZoneInfo

LONDON = ZoneInfo("Europe/London")
ISSUE_TITLE_PREFIX = "Pipeline alert: "
SITE_ORIGIN = "https://www.thepaymentsnerd.co"
RETRY_DELAY_SECONDS = 15 * 60
WORKFLOW_FILE = "generate_news.yml"
DAILY_RUN_JSON_FIELDS = "databaseId,status,createdAt,url,event"
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
ACTIVE_RUN_STATUSES = {
    "queued",
    "in_progress",
    "waiting",
    "requested",
    "pending",
    "action_required",
}

GhApi = Callable[[str, str, dict | None, dict | None], dict]


@dataclass(frozen=True)
class Summary:
    log: str
    reason: str
    exit_code: int
    verdict: str
    should_retry: bool
    alert: bool
    note_recovery: bool
    attempt: int


def parse_attempt(raw: str | None) -> int:
    """Map a workflow input onto a generation attempt. Blank becomes 1."""
    if raw is None or str(raw).strip() == "":
        return 1
    try:
        value = int(str(raw).strip())
    except ValueError:
        return 1
    return value if value >= 1 else 1


def next_retry_attempt(attempt: int, generate_outcome: str) -> int | None:
    """Return 2 after the first generation failure, and never anything else.

    The follow-up is not ``attempt + 1``. Hard-coding 2 means a buggy caller
    cannot walk 2 → 3 → 4.
    """
    if generate_outcome == "failure" and attempt < 2:
        return 2
    return None


def is_truthy(value: str | None) -> bool:
    return (value or "").strip().lower() in {"1", "true", "yes", "y"}


def issue_title(london_date: str) -> str:
    if not DATE_RE.fullmatch(london_date):
        raise ValueError(f"Not a London publication date: {london_date!r}")
    return f"{ISSUE_TITLE_PREFIX}{london_date}"


def issue_page_url(london_date: str) -> str:
    if not DATE_RE.fullmatch(london_date):
        raise ValueError(f"Not a London publication date: {london_date!r}")
    return f"{SITE_ORIGIN}/issues/{london_date}"


def london_today(now: datetime | None = None) -> str:
    current = now if now is not None else datetime.now(LONDON)
    if current.tzinfo is None:
        raise ValueError("london_today requires a timezone-aware datetime")
    return current.astimezone(LONDON).date().isoformat()


def expected_presence_cron(local_now: datetime) -> str:
    """UTC cron that fires at 09:15 Europe/London on this date.

    GitHub cron is UTC. Britain is +00:00 in winter and +01:00 in summer, so
    09:15 London is 09:15 UTC during GMT and 08:15 UTC during BST.
    """
    if local_now.tzinfo is None:
        raise ValueError("expected_presence_cron requires a timezone-aware datetime")
    local = local_now.astimezone(LONDON)
    offset = local.strftime("%z")
    sign = 1 if offset.startswith("+") else -1
    hours = int(offset[1:3])
    minutes = int(offset[3:5])
    utc_minutes = (9 * 60 + 15 - sign * (hours * 60 + minutes)) % (24 * 60)
    utc_hour, utc_minute = divmod(utc_minutes, 60)
    return f"{utc_minute} {utc_hour} * * *"


def should_run_presence_check(event_name: str, schedule: str, local_now: datetime) -> bool:
    """Run the manual check, or the single cron that is 09:15 in London."""
    if event_name == "workflow_dispatch":
        return True
    if event_name != "schedule":
        return False
    return schedule.strip() == expected_presence_cron(local_now)


def classify_daily_run(
    *,
    generate_outcome: str,
    commit_outcome: str,
    changes_committed: str,
    sync_outcome: str,
    email_outcome: str,
    deploy_hook_outcome: str = "",
    deploy_check_outcome: str = "",
    is_weekend: str,
    attempt_raw: str | None,
    on_main: bool,
    job_cancelled: bool,
    job_failed: bool = False,
    run_summary_text: str = "",
) -> Summary:
    """Decide the workflow verdict. Skipped downstream steps are not failures."""
    attempt = parse_attempt(attempt_raw)
    generate = (generate_outcome or "").strip() or "skipped"
    commit = (commit_outcome or "").strip() or "skipped"
    sync = (sync_outcome or "").strip() or "skipped"
    deploy_hook = (deploy_hook_outcome or "").strip() or "skipped"
    deploy_check = (deploy_check_outcome or "").strip() or "skipped"
    email = (email_outcome or "").strip() or "skipped"
    committed = is_truthy(changes_committed)
    weekend = is_truthy(is_weekend)

    status = "\n".join(
        [
            "================================================",
            "WORKFLOW SUMMARY",
            "================================================",
            f"Newsletter generated: {generate}",
            f"Commit step: {commit}",
            f"Changes committed: {str(committed).lower()}",
            f"Supabase sync: {sync}",
            f"Deploy hook: {deploy_hook}",
            f"Production edition: {deploy_check}",
            f"Weekend: {str(weekend).lower()}",
            f"Email acceptance: {email}",
            f"Attempt: {attempt}",
            "",
        ]
    )
    if run_summary_text.strip():
        status += run_summary_text.strip() + "\n\n"

    if job_cancelled or "cancelled" in {generate, commit, sync, deploy_hook, deploy_check, email}:
        reason = "Run cancelled before the pipeline finished."
        return _summary(
            status, reason, 0, "cancelled", False, False, attempt, on_main, committed, generate, job_failed
        )

    if generate == "failure":
        reason = "FAILED: Newsletter generation failed."
        return _summary(
            status, reason, 1, "failure", True, True, attempt, on_main, committed, generate, job_failed
        )

    if generate != "success":
        reason = (
            f"FAILED: Newsletter generation did not run (outcome: {generate}). "
            "An earlier step failed."
        )
        return _summary(
            status, reason, 1, "failure", False, True, attempt, on_main, committed, generate, job_failed
        )

    if commit == "failure":
        reason = "FAILED: Committing the newsletter failed."
        return _summary(
            status, reason, 1, "failure", False, True, attempt, on_main, committed, generate, job_failed
        )

    if sync == "failure":
        reason = "FAILED: Supabase sync failed."
        return _summary(
            status, reason, 1, "failure", False, True, attempt, on_main, committed, generate, job_failed
        )

    if deploy_hook == "failure":
        reason = "FAILED: Vercel deploy hook rejected the request."
        return _summary(
            status, reason, 1, "failure", False, True, attempt, on_main, committed, generate, job_failed
        )

    if deploy_check == "failure":
        reason = "FAILED: Production did not show today's edition before the timeout."
        return _summary(
            status, reason, 1, "failure", False, True, attempt, on_main, committed, generate, job_failed
        )

    if email == "failure":
        reason = "FAILED: Email delivery failed."
        return _summary(
            status, reason, 1, "failure", False, True, attempt, on_main, committed, generate, job_failed
        )

    if weekend:
        reason = (
            "WEEKEND MODE: Newsletter generated, but subscriber email is skipped "
            "on Saturday and Sunday."
        )
        return _summary(
            status, reason, 0, "weekend", False, False, attempt, on_main, committed, generate, job_failed
        )

    if not committed:
        reason = (
            "NO CHANGES: Generated newsletter is identical to the committed version. "
            "This is not an error — nothing was deployed or sent."
        )
        return _summary(
            status, reason, 0, "no_changes", False, False, attempt, on_main, committed, generate, job_failed
        )

    if email == "success":
        reason = (
            "COMPLETE SUCCESS: Newsletter generated, committed, synced, and accepted by Resend."
        )
        return _summary(
            status, reason, 0, "success", False, False, attempt, on_main, committed, generate, job_failed
        )

    reason = "Newsletter generated, committed, and synced."
    return _summary(
        status, reason, 0, "success", False, False, attempt, on_main, committed, generate, job_failed
    )


def _summary(
    status: str,
    reason: str,
    exit_code: int,
    verdict: str,
    retry_candidate: bool,
    alert_candidate: bool,
    attempt: int,
    on_main: bool,
    committed: bool,
    generate_outcome: str,
    job_failed: bool = False,
) -> Summary:
    # A later step can fail after generation succeeded (npm ci, evidence
    # encryption, the deploy hook before its outcome is recorded). That must
    # not be reported as a clean or no-change run. A genuine no-change day
    # exits 0, so job_failed stays false and this does not fire.
    if job_failed and exit_code == 0:
        reason = (
            "FAILED: A pipeline step failed after generation. "
            "Publication or delivery did not finish."
        )
        exit_code = 1
        verdict = "failure"
        retry_candidate = False
        alert_candidate = True
    # Only a real generation failure on main, and only the first one, retries.
    should_retry = bool(
        retry_candidate
        and on_main
        and next_retry_attempt(attempt, generate_outcome) == 2
    )
    # A follow-up that committed can note the open alert. Identical output did
    # not publish today's issue, so a no-change retry must not clear it.
    note_recovery = bool(
        on_main
        and attempt >= 2
        and committed
        and exit_code == 0
        and verdict in {"success", "weekend"}
    )
    return Summary(
        log=status + reason,
        reason=_one_line(reason),
        exit_code=exit_code,
        verdict=verdict,
        should_retry=should_retry,
        alert=bool(alert_candidate and on_main and exit_code != 0),
        note_recovery=note_recovery,
        attempt=attempt,
    )


def _one_line(text: str) -> str:
    return " ".join(text.split())


def page_counts_as_published(london_date: str, status: int | None, final_url: str) -> bool:
    if status != 200:
        return False
    return f"/issues/{london_date}" in (final_url or "")


def supabase_row_state(status: int | None, body: str) -> tuple[bool, bool]:
    """Return ``(checked, present)``. A non-200 response was not checked."""
    if status != 200:
        return False, False
    try:
        data = json.loads(body or "")
    except json.JSONDecodeError:
        return False, False
    if not isinstance(data, list):
        return False, False
    return True, len(data) > 0


def issue_is_published(
    *,
    page_checked: bool,
    page_ok: bool,
    row_checked: bool,
    row_present: bool,
) -> bool:
    """The issue exists if the public page is up or the Supabase row is there."""
    if page_checked and page_ok:
        return True
    if row_checked and row_present:
        return True
    return False


def utc_instant_on_london_date(iso_timestamp: str, london_date: str) -> bool:
    try:
        parsed = datetime.fromisoformat(iso_timestamp.replace("Z", "+00:00"))
    except ValueError:
        return False
    if parsed.tzinfo is None:
        return False
    return parsed.astimezone(LONDON).date().isoformat() == london_date


def active_runs_for_date(runs: list[dict], london_date: str) -> list[dict]:
    matched = []
    for run in runs:
        if run.get("status") not in ACTIVE_RUN_STATUSES:
            continue
        created = str(run.get("createdAt") or "")
        if utc_instant_on_london_date(created, london_date):
            matched.append(run)
    return matched


def retry_dispatch_command(workflow_file: str, ref: str) -> list[str]:
    if not ref or ref.startswith("refs/") or "\n" in ref:
        raise ValueError("ref must be a branch name")
    if workflow_file != WORKFLOW_FILE:
        raise ValueError("retries only re-dispatch the daily pipeline")
    return ["gh", "workflow", "run", workflow_file, "--ref", ref, "-f", "attempt=2"]


def plan_retry_dispatch(attempt_raw: str | None, generate_outcome: str, ref: str) -> list[str] | None:
    if next_retry_attempt(parse_attempt(attempt_raw), generate_outcome) is None:
        return None
    return retry_dispatch_command(WORKFLOW_FILE, ref)


def format_from_address(email_from: str) -> str:
    cleaned = email_from.strip()
    if "\n" in cleaned or "\r" in cleaned:
        raise ValueError("EMAIL_FROM must be a single line")
    if "<" in cleaned and cleaned.endswith(">"):
        return cleaned
    if not EMAIL_RE.fullmatch(cleaned):
        raise ValueError("EMAIL_FROM is not an email address")
    return f"The Payments Nerd <{cleaned}>"


def format_recipient(address: str) -> str:
    cleaned = address.strip()
    if not EMAIL_RE.fullmatch(cleaned):
        raise ValueError("ALERT_EMAIL_TO is not an email address")
    return cleaned


def alert_subject(workflow: str, london_date: str, will_retry: bool) -> str:
    subject = f"[alert] {workflow} ({london_date})"
    if will_retry:
        subject += " - retry scheduled"
    return _one_line(subject)


def alert_body(
    *,
    workflow: str,
    london_date: str,
    reason: str,
    run_url: str,
    attempt: str | None,
    will_retry: bool,
    extra: str = "",
) -> str:
    lines = [
        f"Automated pipeline alert for {london_date} (Europe/London).",
        "",
        f"Workflow: {workflow}",
        f"Reason: {_one_line(reason)}",
        f"Run: {run_url or 'unavailable'}",
    ]
    if attempt:
        lines.append(f"Attempt: {attempt}")
    if will_retry:
        lines.append(
            "Automatic retry: one follow-up run will start in about 15 minutes. "
            "It is attempt 2 and will not schedule another run."
        )
        lines.append(
            "Subscriber email is not sent when generation fails, so the retry "
            "cannot send the newsletter twice for this failure."
        )
    else:
        lines.append("Automatic retry: not scheduled.")
    if extra.strip():
        lines.extend(["", extra.strip()])
    lines.extend(
        [
            "",
            "This is the only open alert issue for this London date. "
            "Later failures are added as comments rather than new issues.",
            "",
            "@cesarhdzmorado",
        ]
    )
    return "\n".join(lines) + "\n"


def find_open_issue(items: list[dict], title: str) -> int | None:
    for item in items:
        if item.get("title") != title:
            continue
        if "pull_request" in item:
            continue
        number = item.get("number")
        if isinstance(number, int):
            return number
    return None


def redact(text: str) -> str:
    cleaned = EMAIL_RE.sub("[redacted-email]", text or "")
    cleaned = re.sub(r"Bearer\s+\S+", "Bearer [redacted]", cleaned)
    cleaned = re.sub(r"re_[A-Za-z0-9]+", "re_[redacted]", cleaned)
    return cleaned[:500]


def resend_payload(email_from: str, recipient: str, subject: str, text: str) -> dict:
    return {
        "from": format_from_address(email_from),
        "to": [format_recipient(recipient)],
        "subject": subject,
        "text": text,
    }


def send_resend_email(api_key: str, payload: dict, opener: Callable | None = None) -> None:
    if not api_key or api_key.startswith("re_your"):
        raise RuntimeError("RESEND_API_KEY is missing")
    request = urllib.request.Request(
        "https://api.resend.com/emails",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "User-Agent": "thepaymentsnerd-pipeline-alert",
        },
        method="POST",
    )
    urlopen = opener or urllib.request.urlopen
    try:
        with urlopen(request, timeout=30) as response:
            status = getattr(response, "status", None)
            if status not in (200, 201):
                raise RuntimeError(f"Resend returned HTTP {status}")
    except urllib.error.HTTPError as exc:
        detail = redact(exc.read(500).decode("utf-8", "replace"))
        raise RuntimeError(f"Resend returned HTTP {exc.code}: {detail}") from exc


def gh_api(method: str, path: str, payload: dict | None = None, query: Mapping[str, str] | None = None) -> dict:
    command = ["gh", "api", "--method", method, path]
    for key, value in (query or {}).items():
        command.extend(["-f", f"{key}={value}"])
    stdin = None
    if payload is not None:
        command.extend(["--input", "-"])
        stdin = json.dumps(payload)
    result = subprocess.run(
        command,
        input=stdin,
        text=True,
        capture_output=True,
        check=False,
    )
    if result.returncode != 0:
        detail = redact(result.stderr.strip() or result.stdout.strip() or "gh api failed")
        raise RuntimeError(detail)
    if not result.stdout.strip():
        return {}
    parsed = json.loads(result.stdout)
    if not isinstance(parsed, dict):
        raise RuntimeError("GitHub API returned an unexpected payload")
    return parsed


def search_open_alert(repo: str, title: str, gh: GhApi = gh_api) -> int | None:
    query = f'repo:{repo} is:issue is:open "{title}" in:title'
    data = gh("GET", "search/issues", None, {"q": query, "per_page": "20"})
    items = data.get("items")
    if not isinstance(items, list):
        return None
    return find_open_issue(items, title)


def upsert_github_issue(repo: str, title: str, body: str, gh: GhApi = gh_api) -> tuple[str, int]:
    existing = search_open_alert(repo, title, gh)
    if existing is not None:
        gh("POST", f"repos/{repo}/issues/{existing}/comments", {"body": body}, None)
        return "commented", existing
    created = gh("POST", f"repos/{repo}/issues", {"title": title, "body": body}, None)
    number = created.get("number")
    if not isinstance(number, int):
        raise RuntimeError("GitHub did not return an issue number")
    return "created", number


def comment_on_issue(repo: str, number: int, body: str, gh: GhApi = gh_api) -> None:
    gh("POST", f"repos/{repo}/issues/{number}/comments", {"body": body}, None)


def write_github_output(path: str, values: dict[str, str]) -> None:
    with open(path, "a", encoding="utf-8") as handle:
        for key, value in values.items():
            if any(char in value for char in "\n\r"):
                raise ValueError(f"{key} must be a single line")
            handle.write(f"{key}={value}\n")


def _read_run_summary() -> str:
    path = os.environ.get("RUN_SUMMARY_PATH", "ai/output/run_summary.txt")
    if not path or not os.path.isfile(path):
        return ""
    with open(path, encoding="utf-8") as handle:
        return handle.read()


def summary_from_env() -> Summary:
    return classify_daily_run(
        generate_outcome=os.environ.get("GENERATE_OUTCOME", ""),
        commit_outcome=os.environ.get("COMMIT_OUTCOME", ""),
        changes_committed=os.environ.get("CHANGES_COMMITTED", ""),
        sync_outcome=os.environ.get("SYNC_OUTCOME", ""),
        deploy_hook_outcome=os.environ.get("DEPLOY_HOOK_OUTCOME", ""),
        deploy_check_outcome=os.environ.get("DEPLOY_CHECK_OUTCOME", ""),
        email_outcome=os.environ.get("EMAIL_OUTCOME", ""),
        is_weekend=os.environ.get("IS_WEEKEND", ""),
        attempt_raw=os.environ.get("ATTEMPT"),
        on_main=is_truthy(os.environ.get("ON_MAIN")),
        job_cancelled=is_truthy(os.environ.get("JOB_CANCELLED")),
        job_failed=is_truthy(os.environ.get("JOB_FAILED")),
        run_summary_text=_read_run_summary(),
    )


def cmd_summary() -> int:
    result = summary_from_env()
    print(result.log)
    output_path = os.environ.get("GITHUB_OUTPUT")
    if output_path:
        write_github_output(
            output_path,
            {
                "verdict": result.verdict,
                "should_retry": str(result.should_retry).lower(),
                "alert": str(result.alert).lower(),
                "note_recovery": str(result.note_recovery).lower(),
                "attempt": str(result.attempt),
                "reason": result.reason,
            },
        )
    summary_path = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary_path:
        with open(summary_path, "a", encoding="utf-8") as handle:
            handle.write(f"### Daily newsletter pipeline\n\n{result.reason}\n")
    return result.exit_code


def _repo() -> str:
    repo = os.environ.get("GITHUB_REPOSITORY", "").strip()
    if not repo or "/" not in repo:
        raise RuntimeError("GITHUB_REPOSITORY is not set")
    return repo


def _run_url() -> str:
    explicit = os.environ.get("ALERT_RUN_URL", "").strip()
    if explicit:
        return explicit
    server = os.environ.get("GITHUB_SERVER_URL", "https://github.com").rstrip("/")
    run_id = os.environ.get("GITHUB_RUN_ID", "").strip()
    if run_id:
        return f"{server}/{_repo()}/actions/runs/{run_id}"
    return ""


def _event_from_env() -> dict[str, str]:
    london_date = os.environ.get("ALERT_DATE", "").strip() or london_today()
    workflow = os.environ.get("ALERT_WORKFLOW", "").strip() or "Pipeline"
    reason = os.environ.get("ALERT_REASON", "").strip() or "Pipeline failed."
    will_retry = is_truthy(os.environ.get("ALERT_WILL_RETRY"))
    attempt = os.environ.get("ALERT_ATTEMPT", "").strip()
    subject = alert_subject(workflow, london_date, will_retry)
    body = alert_body(
        workflow=workflow,
        london_date=london_date,
        reason=reason,
        run_url=_run_url(),
        attempt=attempt or None,
        will_retry=will_retry,
        extra=os.environ.get("ALERT_EXTRA", ""),
    )
    return {
        "date": london_date,
        "title": issue_title(london_date),
        "subject": subject,
        "body": body,
    }


def cmd_notify() -> int:
    event = _event_from_env()
    print(event["subject"])
    if is_truthy(os.environ.get("DRY_RUN")):
        print(event["body"])
        print("Dry run: no GitHub issue and no email.")
        return 0

    failures: list[str] = []
    try:
        action, number = upsert_github_issue(_repo(), event["title"], event["body"])
        print(f"GitHub issue {action}: #{number}")
    except Exception as exc:
        failures.append(f"GitHub issue was not updated: {redact(str(exc))}")
        print(failures[-1], file=sys.stderr)

    missing = [
        name
        for name in ("ALERT_EMAIL_TO", "RESEND_API_KEY", "EMAIL_FROM")
        if not os.environ.get(name, "").strip()
    ]
    if missing:
        failures.append(
            "Alert email was not sent. Set these GitHub Actions secrets: " + ", ".join(missing)
        )
        print(failures[-1], file=sys.stderr)
    else:
        try:
            payload = resend_payload(
                os.environ["EMAIL_FROM"],
                os.environ["ALERT_EMAIL_TO"],
                event["subject"],
                event["body"],
            )
            send_resend_email(os.environ["RESEND_API_KEY"], payload)
            print("Alert email accepted by Resend.")
        except Exception as exc:
            failures.append(f"Alert email was not sent: {redact(str(exc))}")
            print(failures[-1], file=sys.stderr)
    return 1 if failures else 0


def cmd_note_recovery() -> int:
    london_date = os.environ.get("ALERT_DATE", "").strip() or london_today()
    title = issue_title(london_date)
    number = search_open_alert(_repo(), title)
    if number is None:
        print(f"No open alert issue for {london_date}.")
        return 0
    attempt = parse_attempt(os.environ.get("ALERT_ATTEMPT"))
    body = (
        f"The automatic retry (attempt {attempt}) finished and committed the "
        f"{london_date} newsletter.\n\n"
        f"Run: {_run_url() or 'unavailable'}\n\n"
        "The failed attempt did not send subscriber email. Generation has to "
        "succeed and be committed before the send step runs, and the daily send "
        "is also idempotent per publication date.\n"
    )
    comment_on_issue(_repo(), number, body)
    print(f"Noted the recovery on issue #{number}.")
    return 0


def cmd_dispatch_retry() -> int:
    ref = os.environ.get("GITHUB_REF_NAME", "").strip()
    command = plan_retry_dispatch(
        os.environ.get("ATTEMPT"),
        os.environ.get("GENERATE_OUTCOME", ""),
        ref,
    )
    if command is None:
        print(
            f"Not dispatching another retry from attempt {os.environ.get('ATTEMPT', '') or '1'}."
        )
        return 0
    print("Dispatching one daily-pipeline retry:", " ".join(command))
    result = subprocess.run(command, check=False)
    return result.returncode


def cmd_retry_delay() -> int:
    print(RETRY_DELAY_SECONDS)
    return 0


def fetch_url(url: str, headers: dict[str, str] | None = None) -> tuple[int | None, str, str]:
    request = urllib.request.Request(
        url,
        headers={"User-Agent": "thepaymentsnerd-presence-check", **(headers or {})},
    )
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            body = response.read(4000).decode("utf-8", "replace")
            return response.status, response.geturl(), body
    except urllib.error.HTTPError as exc:
        body = exc.read(1000).decode("utf-8", "replace")
        return exc.code, exc.geturl() or url, body
    except urllib.error.URLError as exc:
        return None, url, str(exc.reason)


def fetch_daily_runs(repo: str) -> list[dict]:
    result = subprocess.run(
        [
            "gh",
            "run",
            "list",
            "--repo",
            repo,
            "--workflow",
            WORKFLOW_FILE,
            "--limit",
            "20",
            "--json",
            DAILY_RUN_JSON_FIELDS,
        ],
        text=True,
        capture_output=True,
        check=False,
    )
    if result.returncode != 0:
        raise RuntimeError(redact(result.stderr.strip() or "gh run list failed"))
    data = json.loads(result.stdout or "[]")
    if not isinstance(data, list):
        raise RuntimeError("workflow run list was not a list")
    return data


def presence_detail(
    *,
    london_date: str,
    page_status: int | None,
    final_url: str,
    page_error: str,
    row_checked: bool,
    row_present: bool,
    row_note: str,
    active_runs: list[dict],
    run_list_note: str,
) -> str:
    lines = [
        f"London date: {london_date}",
        f"Public page: {issue_page_url(london_date)}",
        f"HTTP status: {page_status if page_status is not None else 'request failed'}",
    ]
    if final_url:
        lines.append(f"Final URL: {final_url}")
    if page_error and page_status is None:
        lines.append(f"Page error: {page_error}")
    if not row_checked and row_note:
        lines.append(f"Supabase: not confirmed ({row_note})")
    elif row_present:
        lines.append("Supabase: row present")
    else:
        lines.append("Supabase: no row for this publication date")
    if run_list_note:
        lines.append(run_list_note)
    elif active_runs:
        lines.append("Daily pipeline runs still in progress:")
        for run in active_runs:
            lines.append(f"- {run.get('url') or run.get('databaseId')} ({run.get('status')})")
    else:
        lines.append("Daily pipeline runs still in progress: none")
    return "\n".join(lines)


def cmd_presence() -> int:
    now = datetime.now(LONDON)
    event_name = os.environ.get("GITHUB_EVENT_NAME", "")
    schedule = os.environ.get("GITHUB_EVENT_SCHEDULE", "")
    if not should_run_presence_check(event_name, schedule, now):
        print(
            "Skipping presence check. "
            f"Event {event_name or 'unknown'} schedule {schedule or 'n/a'} "
            f"is not 09:15 Europe/London (expected cron {expected_presence_cron(now)!r})."
        )
        return 0

    london_date = os.environ.get("ALERT_DATE", "").strip() or london_today(now)
    page_url = issue_page_url(london_date)
    page_status, final_url, page_body = fetch_url(page_url)
    page_checked = page_status is not None
    page_ok = page_counts_as_published(london_date, page_status, final_url)

    supabase_url = os.environ.get("NEXT_PUBLIC_SUPABASE_URL", "").strip()
    supabase_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    row_checked = False
    row_present = False
    row_note = ""
    if not supabase_url or not supabase_key:
        row_note = "NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is unset"
    else:
        endpoint = (
            supabase_url.rstrip("/")
            + "/rest/v1/newsletters?publication_date=eq."
            + london_date
            + "&select=publication_date"
        )
        row_status, _row_url, row_body = fetch_url(
            endpoint,
            {
                "apikey": supabase_key,
                "Authorization": f"Bearer {supabase_key}",
                "Accept": "application/json",
            },
        )
        row_checked, row_present = supabase_row_state(row_status, row_body)
        if not row_checked:
            row_note = f"HTTP {row_status}" if row_status is not None else "request failed"

    run_list_note = ""
    active_runs: list[dict] = []
    try:
        active_runs = active_runs_for_date(fetch_daily_runs(_repo()), london_date)
    except Exception as exc:
        run_list_note = f"Could not list daily runs: {redact(str(exc))}"

    published = issue_is_published(
        page_checked=page_checked,
        page_ok=page_ok,
        row_checked=row_checked,
        row_present=row_present,
    )
    detail = presence_detail(
        london_date=london_date,
        page_status=page_status,
        final_url=final_url,
        page_error=page_body if page_status is None else "",
        row_checked=row_checked,
        row_present=row_present,
        row_note=row_note,
        active_runs=active_runs,
        run_list_note=run_list_note,
    )
    print(detail)
    if published:
        print(f"Today's newsletter issue ({london_date}) is present.")
        return 0

    print(f"Today's newsletter issue ({london_date}) is not published.")
    os.environ["ALERT_DATE"] = london_date
    os.environ["ALERT_WORKFLOW"] = "Newsletter presence check"
    os.environ["ALERT_REASON"] = (
        f"Today's newsletter issue ({london_date}) is not on the public site "
        "or in Supabase."
    )
    os.environ["ALERT_EXTRA"] = detail
    os.environ["ALERT_WILL_RETRY"] = "false"
    os.environ["ALERT_ATTEMPT"] = ""
    if cmd_notify() != 0:
        return 1
    return 1


def main(argv: list[str] | None = None) -> int:
    args = list(sys.argv[1:] if argv is None else argv)
    commands = {
        "summary": cmd_summary,
        "notify": cmd_notify,
        "presence-check": cmd_presence,
        "dispatch-retry": cmd_dispatch_retry,
        "retry-delay": cmd_retry_delay,
        "note-recovery": cmd_note_recovery,
    }
    if not args or args[0] in {"-h", "--help"}:
        print(__doc__)
        return 0 if args else 2
    command = commands.get(args[0])
    if command is None:
        print(f"Unknown command: {args[0]}", file=sys.stderr)
        return 2
    return command()


if __name__ == "__main__":
    sys.exit(main())
