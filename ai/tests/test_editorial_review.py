import json
import unittest

from ai.src.editorial_review import (
    blocking_issue_lines,
    merge_editor_reviews,
    parse_editor_review,
)


class TestEditorialReview(unittest.TestCase):
    def test_pass_allows_nonblocking_style_suggestions(self):
        review = parse_editor_review(json.dumps({
            "verdict": "PASS",
            "blocking_issues": [],
            "style_issues": [{
                "category": "brand_voice",
                "story_title": "",
                "instruction": "Tighten the final sentence when convenient.",
            }],
        }))

        self.assertEqual(review["verdict"], "PASS")
        self.assertEqual(len(review["style_issues"]), 1)

    def test_blocking_review_requires_supported_category_and_instruction(self):
        review = parse_editor_review(json.dumps({
            "verdict": "NEEDS_REVISION",
            "blocking_issues": [{
                "category": "factual_accuracy",
                "story_title": "Example story",
                "instruction": "Remove the unsupported launch claim.",
            }],
            "style_issues": [],
        }))

        self.assertEqual(
            blocking_issue_lines(review),
            ["factual_accuracy [Example story]: Remove the unsupported launch claim."],
        )

    def test_invalid_or_ambiguous_reviews_fail_closed(self):
        invalid_reviews = [
            "APPROVED",
            json.dumps({"verdict": "PASS", "blocking_issues": [{}], "style_issues": []}),
            json.dumps({
                "verdict": "PASS",
                "blocking_issues": [{
                    "category": "factual_accuracy",
                    "instruction": "Fix it",
                }],
                "style_issues": [],
            }),
            json.dumps({
                "verdict": "NEEDS_REVISION",
                "blocking_issues": [],
                "style_issues": [{
                    "category": "clarity",
                    "instruction": "Make it shorter",
                }],
            }),
            json.dumps({
                "verdict": "NEEDS_REVISION",
                "blocking_issues": [{
                    "category": "subjective_taste",
                    "instruction": "I dislike it",
                }],
                "style_issues": [],
            }),
        ]

        for content in invalid_reviews:
            with self.subTest(content=content):
                with self.assertRaises(ValueError):
                    parse_editor_review(content)

    def test_json_fences_are_tolerated(self):
        review = parse_editor_review(
            '```json\n{"verdict":"PASS","blocking_issues":[],"style_issues":[]}\n```'
        )
        self.assertEqual(review["verdict"], "PASS")

    def test_independent_reviews_merge_all_distinct_blockers(self):
        first = parse_editor_review(json.dumps({
            "verdict": "NEEDS_REVISION",
            "blocking_issues": [{
                "category": "factual_accuracy",
                "story_title": "Story A",
                "instruction": "Qualify the unresolved decision.",
            }],
            "style_issues": [],
        }))
        second = parse_editor_review(json.dumps({
            "verdict": "NEEDS_REVISION",
            "blocking_issues": [{
                "category": "factual_accuracy",
                "story_title": "Story B",
                "instruction": "Remove the unsupported mechanism.",
            }],
            "style_issues": [],
        }))

        merged = merge_editor_reviews(first, second)

        self.assertEqual(merged["verdict"], "NEEDS_REVISION")
        self.assertEqual(len(merged["blocking_issues"]), 2)


if __name__ == "__main__":
    unittest.main()
