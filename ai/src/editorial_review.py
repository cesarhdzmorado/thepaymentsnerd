"""Structured, fail-closed parsing for newsletter editorial reviews."""

from __future__ import annotations

import json
from typing import Any, Dict, List


VERDICTS = {"PASS", "NEEDS_REVISION"}
BLOCKING_CATEGORIES = {
    "factual_accuracy",
    "source_integrity",
    "payments_relevance",
    "output_contract",
    "curiosity_validity",
}


def _strip_json_fence(content: str) -> str:
    text = (content or "").strip()
    if text.startswith("```json"):
        text = text[len("```json"):]
    elif text.startswith("```"):
        text = text[len("```"):]
    if text.endswith("```"):
        text = text[:-3]
    return text.strip()


def _validate_issues(value: Any, *, blocking: bool) -> List[Dict[str, str]]:
    label = "blocking_issues" if blocking else "style_issues"
    if not isinstance(value, list):
        raise ValueError(f"{label} must be a list")

    validated = []
    for index, issue in enumerate(value):
        if not isinstance(issue, dict):
            raise ValueError(f"{label}[{index}] must be an object")
        category = str(issue.get("category", "")).strip()
        instruction = str(issue.get("instruction", "")).strip()
        story_title = str(issue.get("story_title", "")).strip()
        if not category or not instruction:
            raise ValueError(
                f"{label}[{index}] requires non-empty category and instruction"
            )
        if blocking and category not in BLOCKING_CATEGORIES:
            raise ValueError(
                f"{label}[{index}] has unsupported category: {category}"
            )
        validated.append(
            {
                "category": category,
                "story_title": story_title,
                "instruction": instruction,
            }
        )
    return validated


def parse_editor_review(content: str) -> Dict[str, Any]:
    """Parse an Editor response and reject ambiguous or inconsistent verdicts."""
    try:
        value = json.loads(_strip_json_fence(content))
    except (json.JSONDecodeError, TypeError) as exc:
        raise ValueError("Editor review is not valid JSON") from exc

    if not isinstance(value, dict):
        raise ValueError("Editor review must be a JSON object")

    verdict = str(value.get("verdict", "")).strip().upper()
    if verdict not in VERDICTS:
        raise ValueError(f"Unsupported Editor verdict: {verdict or '<missing>'}")

    blocking_issues = _validate_issues(
        value.get("blocking_issues"), blocking=True
    )
    style_issues = _validate_issues(value.get("style_issues"), blocking=False)

    if verdict == "PASS" and blocking_issues:
        raise ValueError("PASS verdict cannot contain blocking issues")
    if verdict == "NEEDS_REVISION" and not blocking_issues:
        raise ValueError("NEEDS_REVISION verdict requires a blocking issue")

    return {
        "verdict": verdict,
        "blocking_issues": blocking_issues,
        "style_issues": style_issues,
    }


def blocking_issue_lines(review: Dict[str, Any]) -> List[str]:
    """Render blocking issues for retry prompts and release errors."""
    lines = []
    for issue in review.get("blocking_issues", []):
        scope = f" [{issue['story_title']}]" if issue.get("story_title") else ""
        lines.append(f"{issue['category']}{scope}: {issue['instruction']}")
    return lines


def merge_editor_reviews(*reviews: Dict[str, Any]) -> Dict[str, Any]:
    """Merge independent reviews without losing distinct blocking findings."""
    merged = {"verdict": "PASS", "blocking_issues": [], "style_issues": []}
    for field in ("blocking_issues", "style_issues"):
        seen = set()
        for review in reviews:
            for issue in review.get(field, []):
                key = (
                    issue.get("category", ""),
                    issue.get("story_title", ""),
                    issue.get("instruction", ""),
                )
                if key in seen:
                    continue
                seen.add(key)
                merged[field].append(dict(issue))
    if merged["blocking_issues"]:
        merged["verdict"] = "NEEDS_REVISION"
    return merged
