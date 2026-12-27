"""Offline tests for the Researcher tool budget and final synthesis step."""

import json
import unittest
from unittest.mock import Mock

from langchain_core.tools import tool

from ai.src.researcher_runtime import (
    RESEARCHER_MAX_TOOL_CALLS,
    ResearchTrace,
    ToolBudgetExceeded,
    ToolCallBudget,
    decode_researcher_payload,
    has_structured_story_candidates,
    run_researcher_with_synthesis,
    wrap_tools_with_budget,
)
from ai.src.tools import consolidate_story_sources, rank_stories_for_selection


FREE_TEXT_STORIES = """
---
STORY 1 - Stripe joins Swish as a participant in Sweden

Source: Finextra - https://www.finextra.com/newsarticle/stripe-swish
Event date: 2026-12-23
Source published: 2026-12-23
Source candidates:
- Finextra | https://www.finextra.com/newsarticle/stripe-swish | 2026-12-23 | Stripe joins Swish | Stripe became a Swish participant.

WHAT HAPPENED:
Stripe joined Swish as a participant.

WHO'S AFFECTED:
Swedish merchants and Stripe.

COMPETITIVE DYNAMICS:
Local payment methods become easier to offer.

SECOND-ORDER EFFECTS:
Watch merchant conversion in Sweden.

SCORECARD:
- base_signal: 16
- trend_bonus: 2
- operator_relevance: 3
- penalties: 0
- final_score: 21
- gate: PASS
---
"""

SYNTHESIS_JSON = {
    "stories": [
        {
            "title": "MoneyGram fined $5M over cyberattack",
            "body": "New York DFS fined MoneyGram $5 million over a 2024 cyberattack.",
            "source_name": "Banking Dive",
            "source_url": "https://www.bankingdive.com/news/moneygram-5-million-penalty-nydfs-cyberattack/886754/",
            "event_date": "2026-12-23",
            "source_published_at": "2026-12-23",
            "source_candidates": [
                {
                    "name": "Banking Dive",
                    "url": "https://www.bankingdive.com/news/moneygram-5-million-penalty-nydfs-cyberattack/886754/",
                    "published_at": "2026-12-23",
                    "title": "MoneyGram fined $5M over cyberattack",
                    "summary": "NYDFS fined MoneyGram $5 million over a 2024 cyber breach.",
                },
                {
                    "name": "NY DFS",
                    "url": "https://www.dfs.ny.gov/reports_and_publications/press_releases/pr20261223",
                    "published_at": "2026-12-23",
                    "title": "DFS Secures $5 Million Cybersecurity Settlement with MoneyGram",
                    "summary": "The department announced a $5 million settlement with MoneyGram.",
                },
            ],
            "second_order_effects": "Watch MFA reset controls at money transmitters.",
            "base_signal": 18,
            "trend_bonus": 2,
            "operator_relevance": 3,
            "penalties": 0,
            "final_score": 23,
            "gate": "PASS",
        },
        {
            "title": "Getnet launches Tap to Pay on iPhone in Spain",
            "body": "Getnet launched Tap to Pay on iPhone for merchants in Spain.",
            "source_name": "The Paypers",
            "source_url": "https://thepaypers.com/payments/news/getnet-launches-tap-to-pay-on-iphone-for-merchants-in-spain",
            "event_date": "2026-12-23",
            "source_published_at": "2026-12-23",
            "source_candidates": [
                {
                    "name": "The Paypers",
                    "url": "https://thepaypers.com/payments/news/getnet-launches-tap-to-pay-on-iphone-for-merchants-in-spain",
                    "published_at": "2026-12-23",
                    "title": "Getnet launches Tap to Pay on iPhone for merchants in Spain",
                    "summary": "Getnet enabled Spanish merchants to accept contactless payments on iPhone.",
                }
            ],
            "second_order_effects": "Watch SoftPOS competition in Spain.",
            "base_signal": 15,
            "trend_bonus": 1,
            "operator_relevance": 3,
            "penalties": 0,
            "final_score": 19,
            "gate": "PASS",
        },
    ],
    "whats_hot": [
        {
            "flag": "🇪🇸",
            "type": "product",
            "company": "Getnet",
            "description": "launches Tap to Pay on iPhone in Spain",
            "source_url": "https://thepaypers.com/payments/news/getnet-launches-tap-to-pay-on-iphone-for-merchants-in-spain",
        }
    ],
}


def _synthesis_json_text() -> str:
    return json.dumps(SYNTHESIS_JSON)


class FakeExecutor:
    def __init__(self, handler):
        self.handler = handler
        self.calls = 0

    def invoke(self, inputs):
        self.calls += 1
        return self.handler(inputs)


@tool
def fake_search(query: str) -> str:
    """Return a canned search snippet for offline tests."""
    return f"result for {query}: MoneyGram fined $5M https://www.bankingdive.com/news/moneygram-5-million-penalty-nydfs-cyberattack/886754/"


class TestResearcherRuntime(unittest.TestCase):
    def test_normal_completion_within_budget(self):
        budget = ToolCallBudget(limit=5)
        trace = ResearchTrace()
        tools = wrap_tools_with_budget([fake_search], budget, trace)
        synthesizer = Mock(side_effect=AssertionError("synthesis should not run"))

        def handler(_inputs):
            tools[0].invoke({"query": "MoneyGram DFS fine"})
            return {"output": FREE_TEXT_STORIES, "intermediate_steps": []}

        result = run_researcher_with_synthesis(
            FakeExecutor(handler),
            synthesizer,
            {"input": "research"},
            budget=budget,
            trace=trace,
            observations_fn=lambda: [],
        )

        self.assertFalse(result["synthesized"])
        self.assertEqual(result["tool_calls"], 1)
        self.assertIn("STORY 1", result["output"])
        synthesizer.assert_not_called()
        self.assertTrue(has_structured_story_candidates(result["output"]))

    def test_hard_tool_budget_triggers_final_synthesis(self):
        budget = ToolCallBudget(limit=3)
        trace = ResearchTrace()
        tools = wrap_tools_with_budget([fake_search], budget, trace)
        synthesizer = Mock(return_value=_synthesis_json_text())

        def handler(_inputs):
            for index in range(10):
                tools[0].invoke({"query": f"follow-up {index}"})
            return {"output": "still researching", "intermediate_steps": []}

        result = run_researcher_with_synthesis(
            FakeExecutor(handler),
            synthesizer,
            {"input": "research"},
            budget=budget,
            trace=trace,
            observations_fn=lambda: [],
        )

        self.assertTrue(result["synthesized"])
        self.assertEqual(budget.used, 3)
        self.assertEqual(result["tool_calls"], 3)
        self.assertIn("hard tool-call budget reached", result["synthesis_reason"])
        synthesizer.assert_called_once()
        evidence, reason = synthesizer.call_args[0]
        self.assertIn("MoneyGram fined $5M", evidence)
        self.assertIn("tool-call budget", reason)
        payload = json.loads(result["output"])
        self.assertGreaterEqual(len(payload["stories"]), 1)

        with self.assertRaises(ToolBudgetExceeded):
            tools[0].invoke({"query": "one more search"})

    def test_fallback_synthesis_when_loop_exits_without_candidates(self):
        budget = ToolCallBudget(limit=RESEARCHER_MAX_TOOL_CALLS)
        trace = ResearchTrace()
        synthesizer = Mock(return_value=_synthesis_json_text())
        executor = FakeExecutor(
            lambda _inputs: {
                "output": "Agent stopped due to iteration limit or time limit.",
                "intermediate_steps": [],
            }
        )

        result = run_researcher_with_synthesis(
            executor,
            synthesizer,
            {"input": "research"},
            budget=budget,
            trace=trace,
            observations_fn=lambda: [
                {
                    "title": "MoneyGram fined $5M over cyberattack",
                    "source_url": "https://www.bankingdive.com/news/moneygram-5-million-penalty-nydfs-cyberattack/886754/",
                    "published": "2026-12-23",
                    "summary": "NYDFS fined MoneyGram $5 million.",
                    "feed_title": "Banking Dive",
                }
            ],
        )

        self.assertTrue(result["synthesized"])
        self.assertIn("without structured story candidates", result["synthesis_reason"])
        synthesizer.assert_called_once()
        evidence, _reason = synthesizer.call_args[0]
        self.assertIn("Agent stopped due to iteration limit", evidence)
        self.assertIn("MoneyGram fined $5M over cyberattack", evidence)
        self.assertTrue(has_structured_story_candidates(result["output"]))

    def test_synthesized_json_survives_parser_and_source_ranking(self):
        parser_invoke = Mock(side_effect=AssertionError("parser should not rewrite synthesis JSON"))
        payload = decode_researcher_payload(_synthesis_json_text(), parser_invoke=parser_invoke)
        parser_invoke.assert_not_called()

        stories = payload["stories"]
        self.assertEqual(len(stories), 2)

        consolidated, decisions = consolidate_story_sources(stories)
        ranked = rank_stories_for_selection(consolidated)

        self.assertEqual(len(ranked), 2)
        self.assertEqual(
            ranked[0]["source_url"],
            "https://www.dfs.ny.gov/reports_and_publications/press_releases/pr20261223",
        )
        self.assertEqual(ranked[0]["source_name"], "NY DFS")
        self.assertEqual(ranked[0]["selection_score"], 23)
        self.assertTrue(decisions)

    def test_free_text_output_still_uses_parser_before_ranking(self):
        parser_invoke = Mock(return_value=Mock(content=_synthesis_json_text()))
        payload = decode_researcher_payload(FREE_TEXT_STORIES, parser_invoke=parser_invoke)
        parser_invoke.assert_called_once_with(FREE_TEXT_STORIES)
        ranked = rank_stories_for_selection(
            consolidate_story_sources(payload["stories"])[0]
        )
        self.assertEqual(ranked[0]["final_score"], 23)

    def test_iteration_stop_message_is_not_treated_as_candidates(self):
        self.assertFalse(
            has_structured_story_candidates(
                "Agent stopped due to iteration limit or time limit."
            )
        )
        self.assertFalse(has_structured_story_candidates(""))
        self.assertTrue(has_structured_story_candidates(FREE_TEXT_STORIES))
        self.assertTrue(has_structured_story_candidates(_synthesis_json_text()))


if __name__ == "__main__":
    unittest.main()
