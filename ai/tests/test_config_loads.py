import os
import unittest
from collections import Counter
from datetime import date
from pathlib import Path

import yaml

from ai.scripts.theme_compiler import (
    blocking_review_findings,
    human_review_findings,
)
from ai.src.main import format_trends_for_prompt

CONFIG_PATH = Path(__file__).resolve().parents[2] / "ai" / "config.yml"

REQUIRED_TREND_FIELDS = {
    "name", "weight", "description", "signals",
    "companies_to_watch", "watch_for",
    "last_reviewed", "added", "status",
}

VALID_STATUSES = {"active", "sunsetting", "archived"}


class TestConfigLoads(unittest.TestCase):
    """Sanity tests for ai/config.yml. Cheap, runs fast, catches the dumb failures."""

    @classmethod
    def setUpClass(cls):
        with open(CONFIG_PATH) as f:
            cls.config = yaml.safe_load(f)
        cls.trends = cls.config.get("current_trends", [])

    def test_config_parses(self):
        self.assertIsInstance(self.config, dict)
        self.assertIn("current_trends", self.config)
        self.assertIn("newsletters", self.config)

    def test_trend_radar_metadata_is_current(self):
        radar = self.config.get("trend_radar", {})
        self.assertEqual(radar.get("review_frequency"), "monthly")
        self.assertEqual(
            radar.get("weight_semantics"),
            "structural editorial importance, not story quotas",
        )
        # Ageing past the monthly window is a human reminder. The weekly
        # theme compiler sets THEME_COMPILER_FRESHNESS=warn so that reminder
        # does not abort a dynamic-state proposal. Every other caller,
        # including the daily pipeline, still fails closed.
        findings = human_review_findings(self.config, today=date.today())
        mode = "warn" if os.environ.get("THEME_COMPILER_FRESHNESS") == "warn" else "fail"
        blocking = blocking_review_findings(findings, mode=mode)
        for finding in findings:
            if finding not in blocking:
                print(f"WARNING: {finding}")
        self.assertEqual(blocking, [])

    def test_source_ranking_is_well_formed(self):
        ranking = self.config.get("source_ranking")
        self.assertIsInstance(ranking, dict)
        self.assertIn("official_domains", ranking)
        self.assertIn("tiers", ranking)
        self.assertIsInstance(ranking.get("default_tier"), int)

        tiers = [entry.get("tier") for entry in ranking["tiers"]]
        self.assertEqual(tiers, sorted(tiers))
        self.assertEqual(len(tiers), len(set(tiers)))

        domains = list(ranking["official_domains"])
        for entry in ranking["tiers"]:
            self.assertIsInstance(entry.get("domains"), list)
            domains.extend(entry["domains"])
        self.assertEqual(len(domains), len(set(domains)))

    def test_model_routing_is_well_formed(self):
        models = self.config.get("models", {})
        self.assertEqual(
            set(models),
            {"researcher", "writer", "editor", "utility"},
        )
        for role, spec in models.items():
            self.assertTrue(spec.get("name"), role)
            self.assertIn(
                spec.get("reasoning_effort"),
                {"none", "low", "medium", "high", "xhigh", "max"},
                role,
            )

    def test_at_least_one_trend(self):
        self.assertGreater(len(self.trends), 0, "current_trends must not be empty")

    def test_theme_compiler_policy_is_configured(self):
        compiler = self.config.get("theme_compiler", {})
        self.assertEqual(compiler.get("proposal_frequency"), "weekly")
        self.assertEqual(compiler.get("structural_review_frequency"), "monthly")
        self.assertLessEqual(compiler.get("max_proposals_per_run", 99), 3)

    def test_dynamic_theme_state_is_bounded_when_present(self):
        for trend in self.trends:
            for field in ("momentum", "confidence"):
                if field in trend:
                    self.assertGreaterEqual(trend[field], 0)
                    self.assertLessEqual(trend[field], 100)
            if "effective_priority" in trend:
                self.assertGreaterEqual(trend["effective_priority"], 1)
                self.assertLessEqual(trend["effective_priority"], 10)

    def test_rendered_prompt_exposes_dynamic_state_when_present(self):
        sample = dict(self.trends[0])
        sample.update({"momentum": 81, "confidence": 72, "effective_priority": 9})
        rendered = format_trends_for_prompt([sample])
        self.assertIn("Structural importance:", rendered)
        self.assertIn("Effective priority: 9/10", rendered)
        self.assertIn("Momentum: 81/100", rendered)
        self.assertIn("Evidence confidence: 72/100", rendered)

    def test_public_copy_stays_out_of_the_agent_prompt(self):
        """public_summary / public_watch_for are for the website only."""
        rendered = format_trends_for_prompt(self.trends)
        for trend in self.trends:
            self.assertIn(trend["description"], rendered)
            self.assertIn(trend["watch_for"], rendered)
            for field in ("public_summary", "public_watch_for"):
                if field in trend:
                    self.assertIsInstance(trend[field], str)
                    self.assertTrue(trend[field].strip(), f"{trend['name']}: empty {field}")
                    self.assertNotIn(trend[field], rendered)

    def test_every_trend_has_required_fields(self):
        for i, trend in enumerate(self.trends):
            missing = REQUIRED_TREND_FIELDS - set(trend.keys())
            self.assertFalse(
                missing,
                f"Trend #{i} ({trend.get('name', '?')}) missing fields: {missing}",
            )

    def test_weights_in_range(self):
        for trend in self.trends:
            w = trend["weight"]
            self.assertIsInstance(w, int, f"Weight must be int: {trend['name']}")
            self.assertGreaterEqual(w, 1, f"Weight < 1: {trend['name']}")
            self.assertLessEqual(w, 10, f"Weight > 10: {trend['name']}")

    def test_no_duplicate_trend_names(self):
        names = [t["name"] for t in self.trends]
        dupes = [n for n, count in Counter(names).items() if count > 1]
        self.assertFalse(dupes, f"Duplicate trend names: {dupes}")

    def test_status_values(self):
        for trend in self.trends:
            self.assertIn(
                trend["status"], VALID_STATUSES,
                f"Trend '{trend['name']}' has invalid status: {trend['status']}",
            )

    def test_signals_are_short_keywords(self):
        """Signals should be short keywords for regex matching, not descriptive sentences."""
        MAX_WORDS = 4
        offenders = []
        for trend in self.trends:
            for signal in trend.get("signals", []):
                if len(signal.split()) > MAX_WORDS:
                    offenders.append(f"{trend['name']!r}: {signal!r}")
        self.assertFalse(
            offenders,
            f"Signals must be ≤{MAX_WORDS} words (will not regex-match well):\n  "
            + "\n  ".join(offenders),
        )

    def test_weight_rubric_caps(self):
        """Weight rubric (header comment in config.yml): max 1 @ weight 10, 3 @ 8, 5 @ 6."""
        weights = [t["weight"] for t in self.trends if t["status"] == "active"]
        self.assertLessEqual(
            sum(1 for w in weights if w == 10), 1,
            "At most 1 trend may be at weight 10 (the rubric cap)",
        )
        self.assertLessEqual(
            sum(1 for w in weights if w >= 8), 3,
            "At most 3 trends may be at weight 8+ (the rubric cap)",
        )

    def test_signals_non_empty(self):
        for trend in self.trends:
            self.assertGreater(
                len(trend.get("signals", [])), 0,
                f"Trend '{trend['name']}' has no signals — won't fire in eval harness",
            )

    def test_prompt_context_is_not_silently_truncated(self):
        for trend in self.trends:
            self.assertLessEqual(
                len(trend.get("signals", [])), 5,
                f"Trend '{trend['name']}' has more than 5 prompt signals",
            )
            self.assertLessEqual(
                len(trend.get("companies_to_watch", [])), 4,
                f"Trend '{trend['name']}' has more than 4 context companies",
            )


if __name__ == "__main__":
    unittest.main()
