import unittest
from pathlib import Path


REPOSITORY_ROOT = Path(__file__).resolve().parents[2]
PAID_WORKFLOW = REPOSITORY_ROOT / ".github/workflows/editorial_selection_eval.yml"
OFFLINE_WORKFLOW = REPOSITORY_ROOT / ".github/workflows/editorial_eval_offline.yml"


class EditorialEvalWorkflowTests(unittest.TestCase):
    def test_paid_eval_runs_only_for_label_or_manual_dispatch(self):
        workflow = PAID_WORKFLOW.read_text(encoding="utf-8")

        self.assertNotIn("push:", workflow)
        self.assertIn("types: [labeled]", workflow)
        self.assertIn("workflow_dispatch:", workflow)
        self.assertIn(
            "if: github.event_name == 'workflow_dispatch' || github.event.label.name == 'run-eval'",
            workflow,
        )
        self.assertIn("OPENAI_API_KEY: ${{ secrets.OPENAI_API_KEY }}", workflow)
        self.assertIn("python ai/scripts/editorial_selection_eval.py --strict", workflow)
        self.assertIn("python ai/scripts/full_edition_eval.py --strict", workflow)
        self.assertNotIn("--predictions", workflow)
        self.assertNotIn("--skip-judge", workflow)

    def test_offline_eval_has_no_paid_secret(self):
        workflow = OFFLINE_WORKFLOW.read_text(encoding="utf-8")

        self.assertIn("types: [opened, synchronize, reopened]", workflow)
        self.assertNotIn("push:", workflow)
        self.assertNotIn("secrets.", workflow)
        self.assertNotIn("OPENAI_API_KEY", workflow)
        self.assertIn(
            "python ai/scripts/editorial_selection_eval.py --predictions ai/evals/editorial_selection/golden_predictions.json --skip-judge --strict",
            workflow,
        )
        self.assertIn(
            "python ai/scripts/full_edition_eval.py --predictions ai/evals/editorial_selection/full_edition_golden_predictions.json --skip-judge --strict",
            workflow,
        )


if __name__ == "__main__":
    unittest.main()
