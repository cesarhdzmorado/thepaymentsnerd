import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from scripts.full_edition_eval import grade_case, summary, validate_prediction, visible_case  # noqa: E402


ROOT = Path(__file__).resolve().parents[2]
CASE = json.loads(
    (ROOT / "ai/evals/editorial_selection/full_edition_cases.json").read_text(encoding="utf-8")
)["cases"][0]
GOLDEN = json.loads(
    (ROOT / "ai/evals/editorial_selection/full_edition_golden_predictions.json").read_text(encoding="utf-8")
)["predictions"][0]


class TestFullEditionEval(unittest.TestCase):
    def test_expected_labels_are_hidden(self):
        shown = visible_case(CASE)
        self.assertNotIn("expected", shown)
        self.assertNotIn("source", shown)

    def test_golden_prediction_passes_contract_roster_and_order(self):
        grade = grade_case(CASE, GOLDEN)
        self.assertTrue(grade["contract"]["pass"])
        self.assertTrue(grade["roster"]["pass"])
        self.assertTrue(grade["order"]["pass"])

    def test_wrong_fifth_story_fails_roster(self):
        prediction = dict(GOLDEN)
        prediction["selected_ids"] = GOLDEN["selected_ids"][:-1] + ["cashpro-self-service"]
        prediction["excluded_ids"] = [
            item for item in GOLDEN["excluded_ids"] if item != "cashpro-self-service"
        ] + ["stripe-stablecoin-cards"]
        prediction["selection_reasons"] = dict(GOLDEN["selection_reasons"])
        prediction["selection_reasons"]["cashpro-self-service"] = "Major bank product."
        grade = grade_case(CASE, prediction)
        self.assertTrue(grade["contract"]["pass"])
        self.assertFalse(grade["roster"]["pass"])

    def test_correct_roster_wrong_order_fails_only_order(self):
        prediction = dict(GOLDEN)
        prediction["selected_ids"] = list(GOLDEN["selected_ids"])
        prediction["selected_ids"][2:4] = reversed(prediction["selected_ids"][2:4])
        grade = grade_case(CASE, prediction)
        self.assertTrue(grade["contract"]["pass"])
        self.assertTrue(grade["roster"]["pass"])
        self.assertFalse(grade["order"]["pass"])

    def test_incomplete_classification_fails_contract(self):
        prediction = dict(GOLDEN)
        prediction["excluded_ids"] = GOLDEN["excluded_ids"][:-1]
        errors = validate_prediction(CASE, prediction)
        self.assertTrue(any("unclassified" in error for error in errors))

    def test_summary_keeps_layers_separate(self):
        grade = grade_case(CASE, GOLDEN)
        grade["reason"] = {"pass": True, "judge_reason": "Specific and grounded."}
        self.assertEqual(summary([grade]), {
            "contract": {"passed": 1, "total": 1},
            "roster": {"passed": 1, "total": 1},
            "order": {"passed": 1, "total": 1},
            "reason": {"passed": 1, "total": 1},
        })

    def test_summary_ignores_reason_when_judge_not_run(self):
        grade = grade_case(CASE, GOLDEN)
        self.assertEqual(summary([grade])["reason"], {"passed": 0, "total": 0})


if __name__ == "__main__":
    unittest.main()
