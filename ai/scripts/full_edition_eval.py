#!/usr/bin/env python3
"""Evaluate a selector against Cesar's complete five-story edition."""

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

DEFAULT_CASES = REPO_ROOT / "ai/evals/editorial_selection/full_edition_cases.json"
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
    return {key: value for key, value in case.items() if key not in {"expected", "source"}}


def selector_messages(taste: str, case: dict[str, Any]) -> list[Any]:
    from langchain_core.messages import HumanMessage, SystemMessage

    system = f"""You select the complete five-story edition for /thepaymentsnerd.

The editorial taste below controls inclusion and order. Numerical scores are
research signals, not quotas. A lower-scored story may displace a higher-scored
story when the taste standard gives a specific reason.

--- EDITORIAL TASTE ---
{taste}
--- END EDITORIAL TASTE ---

Choose exactly five candidates in publication order. Classify every remaining
candidate as excluded. Give a candidate-specific reason for every selected
story. Use only supplied facts and do not infer deployment, adoption, legal
outcomes or financial effects.

Return JSON only:
{{
  "case_id": "...",
  "selected_ids": ["five candidate ids in order"],
  "excluded_ids": ["all ten remaining candidate ids"],
  "selection_reasons": {{"candidate-id": "specific reason"}},
  "edition_rationale": "why this set is stronger than the excluded set",
  "applied_rules": ["short rule names"]
}}
"""
    return [
        SystemMessage(content=system),
        HumanMessage(content=json.dumps(visible_case(case), indent=2)),
    ]


def validate_prediction(case: dict[str, Any], prediction: dict[str, Any]) -> list[str]:
    candidate_ids = {candidate["id"] for candidate in case["candidates"]}
    selected = prediction.get("selected_ids")
    excluded = prediction.get("excluded_ids")
    errors: list[str] = []
    if prediction.get("error"):
        errors.append(f"selector error: {prediction['error']}")
    if prediction.get("case_id") != case["id"]:
        errors.append("case_id does not match")
    if not isinstance(selected, list):
        errors.append("selected_ids must be a list")
        selected = []
    if not isinstance(excluded, list):
        errors.append("excluded_ids must be a list")
        excluded = []
    if len(selected) != 5:
        errors.append(f"selected_ids must contain exactly 5 ids, got {len(selected)}")
    if len(selected) != len(set(selected)):
        errors.append("selected_ids contains duplicates")
    if len(excluded) != len(set(excluded)):
        errors.append("excluded_ids contains duplicates")
    unknown = sorted((set(selected) | set(excluded)) - candidate_ids)
    if unknown:
        errors.append(f"unknown candidate ids: {unknown}")
    overlap = sorted(set(selected) & set(excluded))
    if overlap:
        errors.append(f"selected and excluded overlap: {overlap}")
    missing = sorted(candidate_ids - set(selected) - set(excluded))
    if missing:
        errors.append(f"unclassified candidate ids: {missing}")
    reasons = prediction.get("selection_reasons")
    if not isinstance(reasons, dict):
        errors.append("selection_reasons must be an object")
    else:
        missing_reasons = [item for item in selected if not str(reasons.get(item, "")).strip()]
        if missing_reasons:
            errors.append(f"missing selection reasons: {missing_reasons}")
    if not str(prediction.get("edition_rationale", "")).strip():
        errors.append("edition_rationale must be non-empty")
    return errors


def grade_case(case: dict[str, Any], prediction: dict[str, Any]) -> dict[str, Any]:
    contract_errors = validate_prediction(case, prediction)
    expected_order = case["expected"]["ordered_selected_ids"]
    actual_order = prediction.get("selected_ids", [])
    roster_errors = []
    if set(actual_order) != set(expected_order):
        missing = sorted(set(expected_order) - set(actual_order))
        extra = sorted(set(actual_order) - set(expected_order))
        roster_errors.append(f"wrong roster; missing={missing}, extra={extra}")
    order_errors = []
    if actual_order != expected_order:
        order_errors.append(f"wrong order; expected={expected_order}, actual={actual_order}")
    return {
        "case_id": case["id"],
        "contract": {"pass": not contract_errors, "errors": contract_errors},
        "roster": {"pass": not roster_errors, "errors": roster_errors},
        "order": {"pass": not order_errors, "errors": order_errors},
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
            "candidates": case["candidates"],
            "expected_rationale_rules": case["expected"]["rationale_rules"],
            "selected_ids": prediction.get("selected_ids", []),
            "selection_reasons": prediction.get("selection_reasons", {}),
            "edition_rationale": prediction.get("edition_rationale", ""),
        })
    system = f"""You are a strict independent judge of full-edition reasoning.

Judge reasoning only; deterministic checks grade roster and order. Pass only if
the explanation uses supplied facts, applies the expected editorial rules,
gives a specific reason for every selected story, and invents no outcome.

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
        grade["reason"] = {
            "pass": bool(judgment and judgment.get("pass")),
            "judge_reason": (
                str(judgment.get("reason", "")) if judgment else "judge omitted case"
            ),
        }


def summary(grades: list[dict[str, Any]]) -> dict[str, dict[str, int]]:
    result = {}
    for layer in ("contract", "roster", "order", "reason"):
        evaluated = [grade[layer]["pass"] for grade in grades if grade[layer]["pass"] is not None]
        result[layer] = {
            "passed": sum(bool(value) for value in evaluated),
            "total": len(evaluated),
        }
    return result


def markdown_report(report: dict[str, Any]) -> str:
    lines = [
        "# Full-edition eval",
        "",
        f"- Run: {report['run_at']}",
        f"- Selector: {report['models']['selector']}",
        f"- Judge: {report['models']['judge']}",
        f"- Elapsed: {report['elapsed_seconds']:.2f}s",
        "",
        "## Layer results",
        "",
    ]
    for layer, result in report["summary"].items():
        lines.append(f"- **{layer.title()}:** {result['passed']}/{result['total']}")
    lines.extend(["", "## Cases", ""])
    for grade in report["grades"]:
        lines.append(f"### {grade['case_id']}")
        for layer in ("contract", "roster", "order", "reason"):
            result = grade[layer]
            label = "PASS" if result["pass"] else "FAIL"
            lines.append(f"- {layer.title()}: {label}")
            for error in result.get("errors", []):
                lines.append(f"  - {error}")
        lines.append(f"- Judge: {grade['reason']['judge_reason']}")
        lines.append("")
    return "\n".join(lines).rstrip() + "\n"


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cases", type=Path, default=DEFAULT_CASES)
    parser.add_argument("--taste", type=Path, default=DEFAULT_TASTE)
    parser.add_argument("--config", type=Path, default=DEFAULT_CONFIG)
    parser.add_argument("--predictions", type=Path)
    parser.add_argument("--skip-judge", action="store_true")
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_RESULTS)
    parser.add_argument("--strict", action="store_true")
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

        runtime = ModelRuntime(
            yaml.safe_load(args.config.read_text(encoding="utf-8")),
            register_exit=False,
        )

    if args.predictions:
        predictions = read_json(args.predictions)["predictions"]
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
            except Exception as exc:
                error = f"{type(exc).__name__}: {exc}"
                selector_errors[case["id"]] = error
                predictions.append({
                    "case_id": case["id"],
                    "selected_ids": [],
                    "excluded_ids": [],
                    "selection_reasons": {},
                    "edition_rationale": "Selector failed.",
                    "error": error,
                })

    predictions_by_id = {item.get("case_id"): item for item in predictions}
    ordered_predictions = [
        predictions_by_id.get(case["id"], {
            "case_id": case["id"],
            "selected_ids": [],
            "excluded_ids": [],
            "selection_reasons": {},
            "edition_rationale": "Missing prediction.",
        })
        for case in cases
    ]
    grades = [grade_case(case, prediction) for case, prediction in zip(cases, ordered_predictions)]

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
        except Exception as exc:
            judge_error = f"{type(exc).__name__}: {exc}"
            for grade in grades:
                grade["reason"] = {"pass": False, "judge_reason": f"judge error: {judge_error}"}

    report = {
        "run_at": datetime.now(timezone.utc).isoformat(),
        "case_version": payload["version"],
        "models": {
            "selector": runtime.specs.get("writer", {}).get("name", "predictions file") if runtime else "predictions file",
            "judge": judge_name,
        },
        "elapsed_seconds": round(time.monotonic() - started, 3),
        "summary": summary(grades),
        "grades": grades,
        "predictions": ordered_predictions,
        "errors": {"selector": selector_errors, "judge": judge_error},
        "usage": runtime.report() if runtime else {},
    }
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    args.output_dir.mkdir(parents=True, exist_ok=True)
    json_path = args.output_dir / f"{stamp}-full-edition.json"
    md_path = args.output_dir / f"{stamp}-full-edition.md"
    json_path.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    md_path.write_text(markdown_report(report), encoding="utf-8")
    print(md_path)
    print(json.dumps(report["summary"], separators=(",", ":")))

    if args.strict and any(
        result["passed"] != result["total"] for result in report["summary"].values()
    ):
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
