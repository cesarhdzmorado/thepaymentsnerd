import unittest
from pathlib import Path


MAIN = " ".join(
    (Path(__file__).resolve().parents[1] / "src/main.py")
    .read_text(encoding="utf-8")
    .split()
)


class TestWriterSelectionPolicy(unittest.TestCase):
    def test_numerical_top_five_is_not_a_quota(self):
        self.assertNotIn("Keep at least 4/5 from top PASS-ranked stories", MAIN)
        self.assertIn("There is no minimum quota from the rest of the numerical Top 5", MAIN)

    def test_taste_controls_final_inclusion_and_order(self):
        self.assertIn("Apply the editorial taste to final inclusion and order", MAIN)
        self.assertIn("Every selected story must clear", MAIN)

    def test_top_verified_candidate_cannot_disappear_silently(self):
        self.assertIn("Keep the top verified candidate", MAIN)

    def test_incidents_have_no_keyword_or_exposure_quota(self):
        self.assertNotIn("MATERIAL INCIDENT FLOOR", MAIN)
        self.assertNotIn("critical_operational_incident", MAIN)
        self.assertNotIn("at least $1bn", MAIN)

    def test_blocking_editor_issues_cannot_fall_back_to_original_draft(self):
        self.assertNotIn("keeping the verified Writer draft", MAIN)
        self.assertNotIn("Editor flagged issues but proceeding with publication", MAIN)
        self.assertIn("Starting Post-Revision Editor Review", MAIN)
        self.assertIn("factual Editor issues remain after one revision", MAIN)


if __name__ == "__main__":
    unittest.main()
