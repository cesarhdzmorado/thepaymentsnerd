import sys
import unittest
import json
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from scripts.editorial_selection_eval import (  # noqa: E402
    apply_reason_judgments,
    grade_case,
    layer_summary,
    visible_case,
)


def sample_case():
    return {
        "id": "case-1",
        "kind": "lead",
        "source": "cesar-judgment",
        "question": "Pick one",
        "candidates": [
            {"id": "a", "title": "A"},
            {"id": "b", "title": "B"},
        ],
        "expected": {
            "acceptable_leads": ["a"],
            "required_exclusions": ["b"],
            "rationale_rules": ["broad-consequence"],
        },
    }


def prediction(**overrides):
    value = {
        "case_id": "case-1",
        "lead_id": "a",
        "ranking": ["a", "b"],
        "excluded_ids": ["b"],
        "rationale": "A changes the whole ecosystem.",
        "applied_rules": ["broad-consequence"],
    }
    value.update(overrides)
    return value


class TestEditorialSelectionEval(unittest.TestCase):
    def test_expected_labels_are_hidden_from_selector(self):
        shown = visible_case(sample_case())
        self.assertNotIn("expected", shown)
        self.assertNotIn("source", shown)

    def test_hybrid_grade_passes_correct_outcome(self):
        grade = grade_case(sample_case(), prediction())
        self.assertTrue(grade["gate"]["pass"])
        self.assertTrue(grade["selection"]["pass"])
        self.assertIsNone(grade["reason"]["pass"])

    def test_gate_failure_cannot_be_hidden_by_correct_lead(self):
        grade = grade_case(sample_case(), prediction(excluded_ids=[]))
        self.assertFalse(grade["gate"]["pass"])
        self.assertTrue(grade["selection"]["pass"])
        self.assertIn("missing required exclusions", grade["gate"]["errors"][0])

    def test_wrong_lead_fails_selection_independently(self):
        grade = grade_case(sample_case(), prediction(lead_id="b"))
        self.assertFalse(grade["gate"]["pass"])
        self.assertFalse(grade["selection"]["pass"])

    def test_invalid_candidate_id_fails_gate_validation(self):
        grade = grade_case(sample_case(), prediction(ranking=["a", "unknown"]))
        self.assertFalse(grade["gate"]["pass"])
        self.assertIn("unknown ids", grade["gate"]["errors"][0])

    def test_selector_execution_error_is_a_gate_failure(self):
        grade = grade_case(sample_case(), prediction(error="model unavailable"))
        self.assertFalse(grade["gate"]["pass"])
        self.assertIn("selector error", grade["gate"]["errors"][0])

    def test_reason_judgment_is_applied_separately(self):
        grade = grade_case(sample_case(), prediction())
        apply_reason_judgments(
            [grade],
            {"case-1": {"case_id": "case-1", "pass": False, "reason": "Generic"}},
        )
        self.assertTrue(grade["gate"]["pass"])
        self.assertTrue(grade["selection"]["pass"])
        self.assertFalse(grade["reason"]["pass"])

    def test_layer_summary_ignores_non_applicable_selection(self):
        lead_grade = grade_case(sample_case(), prediction())
        gate_case = sample_case()
        gate_case["id"] = "case-2"
        gate_case["kind"] = "gate"
        gate_case["expected"]["acceptable_leads"] = []
        gate_prediction = prediction(case_id="case-2", lead_id=None)
        gate_grade = grade_case(gate_case, gate_prediction)
        self.assertEqual(layer_summary([lead_grade, gate_grade], "selection"), {"passed": 1, "total": 1})

    def test_all_committed_cases_have_a_valid_passing_outcome(self):
        cases_path = Path(__file__).resolve().parents[1] / "evals/editorial_selection/cases.json"
        cases = json.loads(cases_path.read_text(encoding="utf-8"))["cases"]
        self.assertEqual(len(cases), 10)
        self.assertEqual(len({case["id"] for case in cases}), len(cases))

        for case in cases:
            candidate_ids = [candidate["id"] for candidate in case["candidates"]]
            acceptable = case["expected"]["acceptable_leads"]
            required_exclusions = case["expected"]["required_exclusions"]
            synthetic_prediction = {
                "case_id": case["id"],
                "lead_id": acceptable[0] if acceptable else None,
                "ranking": candidate_ids,
                "excluded_ids": required_exclusions,
                "rationale": "Uses the expected evidence-backed editorial rule.",
                "applied_rules": case["expected"]["rationale_rules"],
            }
            grade = grade_case(case, synthetic_prediction)
            self.assertTrue(grade["gate"]["pass"], case["id"])
            if grade["selection"]["applicable"]:
                self.assertTrue(grade["selection"]["pass"], case["id"])


if __name__ == "__main__":
    unittest.main()
