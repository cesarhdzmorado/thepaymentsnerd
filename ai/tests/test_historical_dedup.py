import os
import unittest
from datetime import date, datetime, timedelta
from pathlib import Path
from unittest.mock import MagicMock, patch

from ai.src.main import HistoricalDedupError, get_recent_stories
from ai.src.tools import (
    EVENT_DEDUPE_LOOKBACK_DAYS,
    filter_against_history,
    filter_whats_hot_against_history,
)


TODAY = date(2026, 12, 15)
RUN_SUMMARY = Path("ai/output/run_summary.txt")


def _supabase_client(rows):
    response = MagicMock()
    response.data = rows
    query = MagicMock()
    query.select.return_value = query
    query.gte.return_value = query
    query.order.return_value = query
    query.execute.return_value = response
    client = MagicMock()
    client.table.return_value = query
    return client, query


class TestGetRecentStoriesFailsClosed(unittest.TestCase):
    def test_missing_credentials_abort_instead_of_skipping(self):
        env = {
            "NEXT_PUBLIC_SUPABASE_URL": "",
            "NEXT_PUBLIC_SUPABASE_ANON_KEY": "",
            "SUPABASE_SERVICE_ROLE_KEY": "",
            "TPN_ALLOW_MISSING_DEDUP_HISTORY": "",
        }
        with patch.dict(os.environ, env, clear=False):
            with patch("ai.src.main.create_client") as create_client:
                with self.assertRaises(HistoricalDedupError) as caught:
                    get_recent_stories()
        create_client.assert_not_called()
        message = str(caught.exception)
        self.assertIn("HISTORICAL DEDUP ABORTED", message)
        self.assertIn("will not be published", message)
        self.assertIn("HISTORICAL DEDUP ABORTED", RUN_SUMMARY.read_text(encoding="utf-8"))

    def test_supabase_error_aborts_instead_of_returning_empty(self):
        env = {
            "NEXT_PUBLIC_SUPABASE_URL": "https://example.supabase.co",
            "NEXT_PUBLIC_SUPABASE_ANON_KEY": "anon-key",
            "SUPABASE_SERVICE_ROLE_KEY": "",
        }
        client, query = _supabase_client([])
        query.execute.side_effect = RuntimeError("connection reset")
        with patch.dict(os.environ, env, clear=False):
            with patch("ai.src.main.create_client", return_value=client):
                with self.assertRaises(HistoricalDedupError) as caught:
                    get_recent_stories()
        message = str(caught.exception)
        self.assertIn("HISTORICAL DEDUP ABORTED", message)
        self.assertIn("connection reset", message)
        self.assertIn("will not be published", message)
        self.assertNotIn("anon-key", message)
        self.assertIn("connection reset", RUN_SUMMARY.read_text(encoding="utf-8"))

    def test_successful_read_returns_stories_and_whats_hot(self):
        env = {
            "NEXT_PUBLIC_SUPABASE_URL": "https://example.supabase.co",
            "NEXT_PUBLIC_SUPABASE_ANON_KEY": "anon-key",
        }
        rows = [{
            "publication_date": "2026-12-14",
            "content": {
                "news": [{
                    "title": "Monzo raises $500 million",
                    "body": "The bank secured a new round.",
                    "source": {"url": "https://example.com/monzo"},
                }],
                "whats_hot": [{
                    "company": "Monzo",
                    "type": "fundraising",
                    "description": "Raises $500 million",
                    "source_url": "https://example.com/monzo-hot",
                }],
                "perspective": "Funding is back.",
                "curiosity": {"text": "A payments fact."},
            },
        }]
        client, query = _supabase_client(rows)
        before = (datetime.now() - timedelta(days=7)).strftime("%Y-%m-%d")
        with patch.dict(os.environ, env, clear=False):
            with patch("ai.src.main.create_client", return_value=client):
                result = get_recent_stories()
        after = (datetime.now() - timedelta(days=7)).strftime("%Y-%m-%d")

        self.assertIn(query.gte.call_args.args[1], {before, after})
        self.assertEqual(len(result["stories"]), 1)
        self.assertEqual(result["stories"][0]["source_url"], "https://example.com/monzo")
        self.assertEqual(result["stories"][0]["date"], "2026-12-14")
        self.assertEqual(result["whats_hot"][0]["company"], "Monzo")
        self.assertEqual(result["whats_hot"][0]["section"], "whats_hot")
        self.assertEqual(result["perspectives"][0]["text"], "Funding is back.")
        self.assertEqual(result["curiosities"][0]["text"], "A payments fact.")

    def test_missing_credentials_continue_only_when_no_publish_opt_in_is_set(self):
        env = {
            "NEXT_PUBLIC_SUPABASE_URL": "",
            "NEXT_PUBLIC_SUPABASE_ANON_KEY": "",
            "SUPABASE_SERVICE_ROLE_KEY": "",
            "TPN_ALLOW_MISSING_DEDUP_HISTORY": "true",
        }
        with patch.dict(os.environ, env, clear=False):
            with patch("ai.src.main.create_client") as create_client:
                result = get_recent_stories()
        create_client.assert_not_called()
        self.assertEqual(result["stories"], [])
        self.assertEqual(result["whats_hot"], [])

    def test_read_error_still_aborts_when_no_publish_opt_in_is_set(self):
        env = {
            "NEXT_PUBLIC_SUPABASE_URL": "https://example.supabase.co",
            "NEXT_PUBLIC_SUPABASE_ANON_KEY": "anon-key",
            "TPN_ALLOW_MISSING_DEDUP_HISTORY": "true",
        }
        client, query = _supabase_client([])
        query.execute.side_effect = RuntimeError("connection reset")
        with patch.dict(os.environ, env, clear=False):
            with patch("ai.src.main.create_client", return_value=client):
                with self.assertRaises(HistoricalDedupError) as caught:
                    get_recent_stories()
        self.assertIn("connection reset", str(caught.exception))

    def test_empty_history_is_a_successful_check(self):
        env = {
            "NEXT_PUBLIC_SUPABASE_URL": "https://example.supabase.co",
            "SUPABASE_SERVICE_ROLE_KEY": "service-key",
        }
        client, _query = _supabase_client([])
        with patch.dict(os.environ, env, clear=False):
            with patch("ai.src.main.create_client", return_value=client):
                result = get_recent_stories(days_back=7)
        self.assertEqual(result["stories"], [])
        self.assertEqual(result["whats_hot"], [])
        self.assertEqual(result["perspectives"], [])


class TestEventLevelDedup(unittest.TestCase):
    def test_lookback_is_seven_days(self):
        self.assertEqual(EVENT_DEDUPE_LOOKBACK_DAYS, 7)

    def test_rewritten_story_with_different_url_and_title_is_removed(self):
        historical = [{
            "title": "Klarna raises $500 million Series D",
            "body": "Klarna raised $500 million from new investors.",
            "source_url": "https://www.ft.com/content/klarna-round",
            "date": "2026-12-12",
        }]
        new = [{
            "title": "Klarna secures $500m to expand US checkout",
            "body": "The BNPL firm secured $500 million.",
            "source": {"url": "https://www.finextra.com/klarna-financing"},
        }]

        filtered, removed = filter_against_history(
            new,
            historical,
            use_hybrid=False,
            use_embeddings=False,
            today=TODAY,
        )

        self.assertEqual(filtered, [])
        self.assertEqual(len(removed), 1)
        self.assertIn("Same underlying event", removed[0]["reason"])
        self.assertIn("klarna", removed[0]["reason"])

    def test_different_event_for_the_same_company_is_kept(self):
        historical = [{
            "title": "Visa launches real-time fraud scoring for issuers",
            "body": "Visa unveiled issuer fraud scoring.",
            "source_url": "https://www.reuters.com/visa-fraud",
            "date": "2026-12-11",
        }]
        new = [{
            "title": "Visa unveils stablecoin settlement for merchants",
            "body": "Visa launched stablecoin settlement.",
            "source": {"url": "https://www.bloomberg.com/visa-stablecoin"},
        }]

        filtered, removed = filter_against_history(
            new,
            historical,
            use_hybrid=False,
            use_embeddings=False,
            today=TODAY,
        )

        self.assertEqual(removed, [])
        self.assertEqual(len(filtered), 1)

    def test_same_acquisition_with_rewritten_headline_is_removed(self):
        historical = [{
            "title": "Capital One agrees to buy Brex",
            "body": "Capital One will acquire Brex.",
            "source_url": "https://www.reuters.com/capital-one-brex",
            "date": "2026-12-10",
        }]
        new = [{
            "title": "Brex bought by Capital One, people familiar say",
            "body": "The deal would combine Capital One and Brex.",
            "source": {"url": "https://www.bloomberg.com/brex-sale"},
        }]

        filtered, removed = filter_against_history(
            new,
            historical,
            use_hybrid=False,
            use_embeddings=False,
            today=TODAY,
        )

        self.assertEqual(filtered, [])
        self.assertIn("Same underlying event", removed[0]["reason"])
        self.assertIn("brex", removed[0]["reason"])

    def test_different_acquisition_is_kept(self):
        historical = [{
            "title": "Capital One agrees to buy Brex for $5 billion",
            "body": "Capital One will acquire Brex.",
            "source_url": "https://www.reuters.com/capital-one-brex",
            "date": "2026-12-10",
        }]
        new = [{
            "title": "Capital One to purchase Discover in a separate card deal",
            "body": "Capital One is buying Discover.",
            "source": {"url": "https://www.wsj.com/capital-one-discover"},
        }]

        filtered, removed = filter_against_history(
            new,
            historical,
            use_hybrid=False,
            use_embeddings=False,
            today=TODAY,
        )

        self.assertEqual(removed, [])
        self.assertEqual(len(filtered), 1)

    def test_different_funding_amount_is_kept(self):
        historical = [{
            "title": "Klarna raises $200 million in fresh equity",
            "body": "Klarna raised $200 million.",
            "source_url": "https://www.ft.com/klarna-200",
            "date": "2026-12-09",
        }]
        new = [{
            "title": "Klarna raises $500 million Series D",
            "body": "Klarna secured $500 million.",
            "source": {"url": "https://www.bloomberg.com/klarna-500"},
        }]

        filtered, removed = filter_against_history(
            new,
            historical,
            use_hybrid=False,
            use_embeddings=False,
            today=TODAY,
        )

        self.assertEqual(removed, [])
        self.assertEqual(len(filtered), 1)

    def test_event_outside_seven_day_window_does_not_suppress(self):
        historical = [{
            "title": "Klarna raises $500 million Series D",
            "body": "Klarna raised $500 million.",
            "source_url": "https://www.ft.com/klarna-old",
            "date": "2026-12-07",
        }]
        new = [{
            "title": "Klarna secures $500m to expand US checkout",
            "body": "Klarna secured $500 million.",
            "source": {"url": "https://www.finextra.com/klarna-new"},
        }]

        filtered, removed = filter_against_history(
            new,
            historical,
            use_hybrid=False,
            use_embeddings=False,
            today=TODAY,
        )

        self.assertEqual(removed, [])
        self.assertEqual(len(filtered), 1)

    def test_event_on_the_seventh_day_still_suppresses(self):
        historical = [{
            "title": "Klarna raises $500 million Series D",
            "body": "Klarna raised $500 million.",
            "source_url": "https://www.ft.com/klarna-week",
            "date": "2026-12-08",
        }]
        new = [{
            "title": "Klarna secures $500m to expand US checkout",
            "body": "Klarna secured $500 million.",
            "source": {"url": "https://www.finextra.com/klarna-week"},
        }]

        filtered, _removed = filter_against_history(
            new,
            historical,
            use_hybrid=False,
            use_embeddings=False,
            today=TODAY,
        )

        self.assertEqual(filtered, [])

    def test_whats_hot_repeats_recent_story_event(self):
        historical = [{
            "title": "Monzo secures $500m to fund European expansion",
            "body": "The UK bank raised $500 million.",
            "source_url": "https://www.ft.com/content/monzo-round",
            "date": "2026-12-12",
        }]
        whats_hot = [{
            "company": "Monzo",
            "type": "fundraising",
            "description": "Raises $500 million at a reported valuation.",
            "source_url": "https://sifted.eu/articles/monzo-new",
        }]

        filtered, removed = filter_whats_hot_against_history(
            whats_hot,
            historical,
            today=TODAY,
        )

        self.assertEqual(filtered, [])
        self.assertIn("Same underlying event", removed[0]["reason"])

    def test_whats_hot_repeats_recent_whats_hot_event(self):
        historical = [{
            "company": "Identos",
            "type": "M&A",
            "description": "Acquires Interac's 2Keys digital-identity business",
            "source_url": "https://www.finextra.com/identos-old",
            "date": "2026-12-10",
        }]
        whats_hot = [{
            "company": "Identos",
            "type": "M&A",
            "description": "Buys the 2Keys identity unit from Interac",
            "source_url": "https://www.pymnts.com/identos-new",
        }]

        filtered, removed = filter_whats_hot_against_history(
            whats_hot,
            historical,
            today=TODAY,
        )

        self.assertEqual(filtered, [])
        self.assertIn("Same underlying event", removed[0]["reason"])

    def test_whats_hot_different_event_is_kept(self):
        historical = [{
            "company": "Monzo",
            "type": "fundraising",
            "description": "Raises $500 million",
            "source_url": "https://sifted.eu/monzo-round",
            "date": "2026-12-12",
        }]
        whats_hot = [{
            "company": "Monzo",
            "type": "product",
            "description": "Launches a business account for freelancers",
            "source_url": "https://www.finextra.com/monzo-account",
        }]

        filtered, removed = filter_whats_hot_against_history(
            whats_hot,
            historical,
            today=TODAY,
        )

        self.assertEqual(removed, [])
        self.assertEqual(filtered, whats_hot)

    def test_main_story_repeats_recent_whats_hot_event(self):
        historical_hot = [{
            "company": "Monzo",
            "type": "fundraising",
            "title": "Monzo Raises $500 million",
            "description": "Raises $500 million",
            "body": "Raises $500 million",
            "source_url": "https://sifted.eu/monzo-old",
            "date": "2026-12-10",
            "section": "whats_hot",
        }]
        new = [{
            "title": "Monzo secures $500m growth financing",
            "body": "Monzo raised $500 million from existing investors.",
            "source": {"url": "https://www.ft.com/monzo-round"},
        }]

        filtered, removed = filter_against_history(
            new,
            historical_hot,
            use_hybrid=False,
            use_embeddings=False,
            today=TODAY,
        )

        self.assertEqual(filtered, [])
        self.assertIn("Same underlying event", removed[0]["reason"])


if __name__ == "__main__":
    unittest.main()
