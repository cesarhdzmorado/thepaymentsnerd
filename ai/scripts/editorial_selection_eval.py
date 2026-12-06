#!/usr/bin/env python3
"""Run the layered /thepaymentsnerd editorial-selection evaluation."""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[2]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))


DEFAULT_CASES = REPO_ROOT / "ai/evals/editorial_selection/cases.json"
DEFAULT_TASTE = REPO_ROOT / "docs/business-context/editorial-taste.md"
DEFAULT_CONFIG = REPO_ROOT / "ai/config.yml"
DEFAULT_RESULTS = REPO_ROOT / "ai/evals/editorial_selection/results"


def read_json(path: Path) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def parse_model_json(content: str) -> dict[str, Any]:
    text = content.strip()
    if text.startswith("```json"):
        text = text[len("```json"):]
    elif text.startswith("```"):
        text = text[len("```"):]
    if text.endswith("```"):
        text = text[:-3]
    value = json.loads(text.strip())
    if not isinstance(value, dict):
        raise ValueError("model output must be a JSON object")
    return value


def visible_case(case: dict[str, Any]) -> dict[str, Any]:
    """Remove labels that would leak the expected answer to the selector."""
    return {
        key: value
        for key, value in case.items()
        if key not in {"expected", "source"}
    }


def selector_messages(taste: str, case: dict[str, Any]) -> list[Any]:
    from langchain_core.messages import HumanMessage, SystemMessage

    system = f"""You are selecting stories for /thepaymentsnerd.

Follow the editorial taste below. Treat it as the controlling standard.

--- EDITORIAL TASTE ---
{taste}
--- END EDITORIAL TASTE ---

For a lead case, rank every candidate and choose one lead.
For an exclude or gate case, exclude every candidate that fails freshness,
novelty or payments-relevance rules. You may still rank the remaining stories.
Use only supplied facts. Do not infer deployment, adoption, legal outcomes or
financial effects that are not stated.

Return JSON only with this schema:
{{
  "case_id": "...",
  "lead_id": "candidate-id or null",
  "ranking": ["candidate-id", "..."],
  "excluded_ids": ["candidate-id", "..."],
  "rationale": "specific reason for the lead or exclusion",
  "applied_rules": ["short rule names"]
}}
"""
    return [
        SystemMessage(content=system),
        HumanMessage(content=json.dumps(visible_case(case), indent=2)),
    ]


def validate_prediction(case: dict[str, Any], prediction: dict[str, Any]) -> list[str]:
    candidate_ids = {candidate["id"] for candidate in case["candidates"]}
    errors: list[str] = []
    if prediction.get("error"):
        errors.append(f"selector error: {prediction['error']}")
    if prediction.get("case_id") != case["id"]:
        errors.append("case_id does not match")
    lead_id = prediction.get("lead_id")
    if lead_id is not None and lead_id not in candidate_ids:
        errors.append(f"unknown lead_id: {lead_id}")
    ranking = prediction.get("ranking")
    if not isinstance(ranking, list):
        errors.append("ranking must be a list")
    else:
        unknown = [item for item in ranking if item not in candidate_ids]
        if unknown:
            errors.append(f"ranking contains unknown ids: {unknown}")
        if len(ranking) != len(set(ranking)):
            errors.append("ranking contains duplicates")
    excluded = prediction.get("excluded_ids")
    if not isinstance(excluded, list):
        errors.append("excluded_ids must be a list")
    else:
        unknown = [item for item in excluded if item not in candidate_ids]
        if unknown:
            errors.append(f"excluded_ids contains unknown ids: {unknown}")
    if not isinstance(prediction.get("rationale"), str) or not prediction.get("rationale", "").strip():
        errors.append("rationale must be a non-empty string")
    return errors


def grade_case(case: dict[str, Any], prediction: dict[str, Any]) -> dict[str, Any]:
    validation_errors = validate_prediction(case, prediction)
    expected = case["expected"]
    required_exclusions = set(expected.get("required_exclusions", []))
    actual_exclusions = set(prediction.get("excluded_ids", []))
    lead_id = prediction.get("lead_id")

    gate_errors = list(validation_errors)
    missing_exclusions = sorted(required_exclusions - actual_exclusions)
    if missing_exclusions:
        gate_errors.append(f"missing required exclusions: {missing_exclusions}")
    if lead_id in required_exclusions:
        gate_errors.append(f"required exclusion selected as lead: {lead_id}")

    acceptable_leads = set(expected.get("acceptable_leads", []))
    selection_applicable = bool(acceptable_leads)
    selection_errors: list[str] = []
    if selection_applicable and lead_id not in acceptable_leads:
        selection_errors.append(
            f"lead {lead_id!r} not in acceptable leads {sorted(acceptable_leads)}"
        )

    return {
        "case_id": case["id"],
        "kind": case["kind"],
        "gate": {"pass": not gate_errors, "errors": gate_errors},
        "selection": {
            "applicable": selection_applicable,
            "pass": not selection_errors if selection_applicable else None,
            "errors": selection_errors,
        },
        "reason": {"pass": None, "judge_reason": "not run"},
    }


def judge_messages(
    taste: str,
    cases_by_id: dict[str, dict[str, Any]],
    predictions: list[dict[str, Any]],
) -> list[Any]:
    from langchain_core.messages import HumanMessage, SystemMessage

    items = []
    for prediction in predictions:
        case = cases_by_id[prediction["case_id"]]
        items.append({
            "case_id": case["id"],
            "question": case["question"],
            "candidates": case["candidates"],
            "expected_rationale_rules": case["expected"].get("rationale_rules", []),
            "selector_rationale": prediction.get("rationale", ""),
        })

    system = f"""You are a strict independent judge of editorial reasoning.

Judge the rationale only. Do not reconsider whether the chosen lead or exclusion
was correct; deterministic checks handle the outcome.

A rationale passes only when it:
1. applies at least one expected rationale rule;
2. grounds the claim in supplied candidate facts;
3. invents no deployment, adoption, legal, financial or operational outcome;
4. explains the preference rather than merely calling a story important.

Editorial standard:
{taste}

Return JSON only:
{{"judgments": [{{"case_id": "...", "pass": true, "reason": "..."}}]}}
"""
    return [SystemMessage(content=system), HumanMessage(content=json.dumps(items, indent=2))]


def apply_reason_judgments(
    grades: list[dict[str, Any]], judgments: dict[str, dict[str, Any]]
) -> None:
    for grade in grades:
        judgment = judgments.get(grade["case_id"])
        if judgment is None:
            grade["reason"] = {"pass": False, "judge_reason": "judge omitted case"}
        else:
            grade["reason"] = {
                "pass": bool(judgment.get("pass")),
                "judge_reason": str(judgment.get("reason", "")),
            }


def layer_summary(grades: list[dict[str, Any]], layer: str) -> dict[str, int]:
    values = []
    for grade in grades:
        result = grade[layer]
        if layer == "selection" and not result["applicable"]:
            continue
        if result["pass"] is not None:
            values.append(bool(result["pass"]))
    return {"passed": sum(values), "total": len(values)}


def markdown_report(report: dict[str, Any]) -> str:
    lines = [
        "# Editorial selection eval",
        "",
        f"- Run: {report['run_at']}",
        f"- Selector: {report['models'].get('selector', 'predictions file')}",
        f"- Judge: {report['models'].get('judge', 'not run')}",
        f"- Elapsed: {report['elapsed_seconds']:.2f}s",
        "",
        "## Layer results",
        "",
    ]
    for layer in ("gate", "selection", "reason"):
        score = report["summary"][layer]
        lines.append(f"- **{layer.title()}:** {score['passed']}/{score['total']}")
    lines.extend(["", "## Cases", ""])
    for grade in report["grades"]:
        lines.append(f"### {grade['case_id']}")
        lines.append(f"- Gate: {'PASS' if grade['gate']['pass'] else 'FAIL'}")
        if grade["selection"]["applicable"]:
            lines.append(f"- Selection: {'PASS' if grade['selection']['pass'] else 'FAIL'}")
        else:
            lines.append("- Selection: N/A")
        reason_pass = grade["reason"]["pass"]
        reason_label = "NOT RUN" if reason_pass is None else ("PASS" if reason_pass else "FAIL")
        lines.append(f"- Reason: {reason_label} — {grade['reason']['judge_reason']}")
        for error in grade["gate"]["errors"] + grade["selection"]["errors"]:
            lines.append(f"- Failure: {error}")
        lines.append("")
    return "\n".join(lines).rstrip() + "\n"


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cases", type=Path, default=DEFAULT_CASES)
    parser.add_argument("--taste", type=Path, default=DEFAULT_TASTE)
    parser.add_argument("--config", type=Path, default=DEFAULT_CONFIG)
    parser.add_argument("--predictions", type=Path, help="Grade saved selector outputs instead of calling a model")
    parser.add_argument("--skip-judge", action="store_true", help="Do not call the rationale judge")
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_RESULTS)
    parser.add_argument("--strict", action="store_true", help="Exit non-zero if any evaluated layer fails")
    return parser


def main() -> int:
    args = build_parser().parse_args()
    started = time.monotonic()
    payload = read_json(args.cases)
    cases = payload["cases"]
    cases_by_id = {case["id"]: case for case in cases}
    taste = args.taste.read_text(encoding="utf-8")
    runtime = None
    if not args.predictions or not args.skip_judge:
        import yaml

        from ai.src.model_runtime import ModelRuntime

        config = yaml.safe_load(args.config.read_text(encoding="utf-8"))
        runtime = ModelRuntime(config, register_exit=False)

    if args.predictions:
        prediction_payload = read_json(args.predictions)
        predictions = prediction_payload["predictions"]
        selector_errors: dict[str, str] = {}
    else:
        if not os.getenv("OPENAI_API_KEY"):
            raise SystemExit("OPENAI_API_KEY is required unless --predictions is supplied")
        assert runtime is not None
        selector = runtime.chat("writer")
        predictions = []
        selector_errors = {}
        for case in cases:
            try:
                response = selector.invoke(selector_messages(taste, case))
                predictions.append(parse_model_json(response.content))
            except Exception as exc:  # preserve the remaining cases and report
                error = f"{type(exc).__name__}: {exc}"
                selector_errors[case["id"]] = error
                predictions.append({
                    "case_id": case["id"],
                    "lead_id": None,
                    "ranking": [],
                    "excluded_ids": [],
                    "rationale": "Selector failed before producing a judgment.",
                    "applied_rules": [],
                    "error": error,
                })

    predictions_by_id = {prediction.get("case_id"): prediction for prediction in predictions}
    ordered_predictions = []
    for case in cases:
        prediction = predictions_by_id.get(case["id"])
        if prediction is None:
            prediction = {
                "case_id": case["id"],
                "lead_id": None,
                "ranking": [],
                "excluded_ids": [],
                "rationale": "Missing prediction.",
                "applied_rules": [],
            }
        ordered_predictions.append(prediction)

    grades = [
        grade_case(case, prediction)
        for case, prediction in zip(cases, ordered_predictions)
    ]

    judge_name = "not run"
    judge_error = None
    if not args.skip_judge:
        if not os.getenv("OPENAI_API_KEY"):
            raise SystemExit("OPENAI_API_KEY is required for the rationale judge")
        assert runtime is not None
        judge = runtime.chat("editor")
        judge_name = runtime.specs.get("editor", {}).get("name", "editor")
        try:
            response = judge.invoke(judge_messages(taste, cases_by_id, ordered_predictions))
            judge_payload = parse_model_json(response.content)
            judgments = {
                item["case_id"]: item
                for item in judge_payload.get("judgments", [])
                if isinstance(item, dict) and item.get("case_id")
            }
            apply_reason_judgments(grades, judgments)
        except Exception as exc:  # always emit an auditable partial report
            judge_error = f"{type(exc).__name__}: {exc}"
            for grade in grades:
                grade["reason"] = {
                    "pass": False,
                    "judge_reason": f"judge error: {judge_error}",
                }

    elapsed = time.monotonic() - started
    report = {
        "run_at": datetime.now(timezone.utc).isoformat(),
        "case_version": payload["version"],
        "models": {
            "selector": (
                runtime.specs.get("writer", {}).get("name", "predictions file")
                if runtime is not None
                else "predictions file"
            ),
            "judge": judge_name,
        },
        "elapsed_seconds": round(elapsed, 3),
        "summary": {
            layer: layer_summary(grades, layer)
            for layer in ("gate", "selection", "reason")
        },
        "grades": grades,
        "predictions": ordered_predictions,
        "errors": {"selector": selector_errors, "judge": judge_error},
        "usage": runtime.report() if runtime is not None else {},
    }

    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    args.output_dir.mkdir(parents=True, exist_ok=True)
    json_path = args.output_dir / f"{stamp}.json"
    md_path = args.output_dir / f"{stamp}.md"
    json_path.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    md_path.write_text(markdown_report(report), encoding="utf-8")
    print(md_path)
    print(json.dumps(report["summary"], separators=(",", ":")))

    if args.strict:
        for layer in ("gate", "selection", "reason"):
            score = report["summary"][layer]
            if score["total"] and score["passed"] != score["total"]:
                return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
