import copy
import unittest
from datetime import date

from ai.scripts.theme_compiler import (
    apply_approved_proposals,
    attach_dynamic_state,
    backtest_config,
    blocking_review_findings,
    human_review_findings,
    render_review,
    validate_trends,
)


def trend(name="Merchant Acquiring", weight=7):
    return {
        "name": name,
        "weight": weight,
        "description": "A specific payments market thesis.",
        "signals": ["merchant acquiring"],
        "companies_to_watch": ["Adyen"],
        "watch_for": "Pricing and margins.",
        "last_reviewed": "2026-10-27",
        "added": "2026-04-26",
        "status": "active",
    }


class TestThemeCompiler(unittest.TestCase):
    def test_reweight_requires_critic_approval_and_two_evidence_events(self):
        config = {"trend_radar": {}, "current_trends": [trend()]}
        proposal = {
            "proposals": [{
                "id": "p1",
                "action": "reweight",
                "target": "Merchant Acquiring",
                "rationale": "Economics became more material.",
                "evidence_event_keys": ["one", "two"],
                "changes": {"weight": 8},
            }]
        }
        candidate, applied = apply_approved_proposals(
            config,
            proposal,
            {"approved_ids": ["p1"]},
            {"one", "two"},
            as_of="2026-11-01",
        )
        self.assertEqual(candidate["current_trends"][0]["weight"], 8)
        self.assertEqual(candidate["current_trends"][0]["last_reviewed"], "2026-10-27")
        self.assertNotIn("as_of", candidate["trend_radar"])
        self.assertEqual([item["id"] for item in applied], ["p1"])

    def test_empty_proposal_does_not_advance_human_review_dates(self):
        """13 Dec 2026: stamping as_of onto an untouched radar made reviews look 47 days old."""
        config = {
            "trend_radar": {"as_of": "2026-12-06", "review_frequency": "monthly"},
            "current_trends": [trend(name="Payment Fraud, Trust & Digital Identity")],
        }
        candidate, applied = apply_approved_proposals(
            config,
            {"summary": "No proposals", "proposals": []},
            {"approved_ids": []},
            set(),
            as_of="2026-12-13",
        )
        self.assertEqual(applied, [])
        self.assertEqual(candidate["trend_radar"]["as_of"], "2026-12-06")
        self.assertEqual(candidate["current_trends"][0]["last_reviewed"], "2026-10-27")
        self.assertEqual(human_review_findings(candidate, today=date(2026, 12, 13)), [])

        stamped = copy.deepcopy(candidate)
        stamped["trend_radar"]["as_of"] = "2026-12-13"
        stale = human_review_findings(stamped, today=date(2026, 12, 13))
        self.assertEqual(
            stale,
            ["Active trend review is stale: Payment Fraud, Trust & Digital Identity"],
        )
        self.assertEqual(blocking_review_findings(stale, mode="warn"), [])
        self.assertEqual(blocking_review_findings(stale, mode="fail"), stale)

    def test_aged_radar_warns_for_the_compiler_and_blocks_a_committed_config(self):
        config = {
            "trend_radar": {"as_of": "2026-10-27"},
            "current_trends": [trend()],
        }
        findings = human_review_findings(config, today=date(2026, 12, 13))
        self.assertIn("Trend radar is stale: monthly review is overdue", findings)
        self.assertEqual(blocking_review_findings(findings, mode="warn"), [])
        self.assertEqual(blocking_review_findings(findings, mode="fail"), findings)

    def test_future_radar_date_still_blocks_when_age_is_only_a_warning(self):
        config = {
            "trend_radar": {"as_of": "2026-12-20"},
            "current_trends": [trend()],
        }
        findings = human_review_findings(config, today=date(2026, 12, 13))
        self.assertEqual(
            blocking_review_findings(findings, mode="warn"),
            ["Trend radar as_of is in the future"],
        )

    def test_added_trend_keeps_the_current_radar_date(self):
        config = {
            "trend_radar": {"as_of": "2026-12-06"},
            "current_trends": [trend()],
        }
        new_trend = trend(name="Digital Euro")
        new_trend.pop("last_reviewed")
        new_trend.pop("added")
        proposal = {"proposals": [{
            "id": "p-add",
            "action": "add",
            "target": "Digital Euro",
            "evidence_event_keys": ["one", "two"],
            "changes": {"trend": new_trend},
        }]}
        candidate, applied = apply_approved_proposals(
            config, proposal, {"approved_ids": ["p-add"]}, {"one", "two"},
            as_of="2026-12-13",
        )
        self.assertEqual([item["id"] for item in applied], ["p-add"])
        added = next(item for item in candidate["current_trends"] if item["name"] == "Digital Euro")
        self.assertEqual(added["added"], "2026-12-13")
        self.assertEqual(added["last_reviewed"], "2026-12-06")
        self.assertEqual(candidate["trend_radar"]["as_of"], "2026-12-06")
        self.assertEqual(human_review_findings(candidate, today=date(2026, 12, 13)), [])

    def test_review_pack_records_age_warnings(self):
        review = render_review(
            {"as_of": "2026-12-13", "lookback_events": 1, "unmatched_events": 0, "themes": []},
            {"proposals": []},
            {},
            [],
            {"coverage_delta": 0},
            ["Active trend review is stale: Payment Fraud, Trust & Digital Identity"],
        )
        self.assertIn("## Human review dates", review)
        self.assertIn("Active trend review is stale: Payment Fraud, Trust & Digital Identity", review)

    def test_unapproved_change_is_not_applied(self):
        config = {"trend_radar": {}, "current_trends": [trend()]}
        proposal = {"proposals": [{
            "id": "p1", "action": "archive", "target": "Merchant Acquiring",
            "evidence_event_keys": ["one", "two"], "changes": {"status": "archived"},
        }]}
        candidate, applied = apply_approved_proposals(
            config, proposal, {"approved_ids": []}, {"one", "two"}, as_of="2026-11-01"
        )
        self.assertEqual(candidate["current_trends"][0]["status"], "active")
        self.assertEqual(applied, [])

    def test_dynamic_state_does_not_replace_structural_weight(self):
        config = {"current_trends": [trend(weight=7)]}
        audit = {"themes": [{
            "name": "Merchant Acquiring", "momentum": 91,
            "confidence": 75, "effective_priority": 9,
        }]}
        attach_dynamic_state(config, audit)
        item = config["current_trends"][0]
        self.assertEqual(item["weight"], 7)
        self.assertEqual(item["effective_priority"], 9)

    def test_validator_blocks_weight_inflation(self):
        trends = [trend("A", 10), trend("B", 10)]
        self.assertIn("more than one active weight-10 trend", validate_trends(trends))

    def test_backtest_reports_coverage_delta(self):
        config = {"current_trends": [trend()]}
        candidate = {"current_trends": [trend()]}
        candidate["current_trends"][0]["signals"] = ["merchant acquiring", "new rail"]
        records = [{
            "event_key": "one", "publication_date": "2026-11-01",
            "title": "A new rail launches", "summary": "", "source_url": "https://example.com",
        }]
        result = backtest_config(config, candidate, records)
        self.assertEqual(result["unmatched_before"], 1)
        self.assertEqual(result["unmatched_after"], 0)
        self.assertEqual(result["coverage_delta"], 1)


if __name__ == "__main__":
    unittest.main()
