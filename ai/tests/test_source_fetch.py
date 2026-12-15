"""Unit tests for source fetching: blocked pages, official feeds, and search."""

import os
import sys
import types
import unittest
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import MagicMock, patch

import feedparser
import requests
import yaml

from ai.src.evidence_collector import clear_observations, record_rss_entries
from ai.src.main import format_news_source_line
from ai.src import tools
from ai.src.tools import (
    SOURCE_FETCH_RULES,
    rss_tool,
    scrape_tool,
    search_tool,
)

def _install_duckduckgo_stub_if_missing() -> None:
    """The weekly compiler omits duckduckgo-search. Search tests still patch it.

    The import inside ``_search_duckduckgo`` is lazy so that job can run
    without the package. ``patch("duckduckgo_search.DDGS")`` imports the
    real module, so give the tests the exception types they catch when the
    package is not installed. Leave a real install untouched.
    """
    try:
        import duckduckgo_search.exceptions  # noqa: F401
    except ImportError:
        exceptions = types.ModuleType("duckduckgo_search.exceptions")

        class RatelimitException(Exception):
            pass

        class DuckDuckGoSearchException(Exception):
            pass

        exceptions.RatelimitException = RatelimitException
        exceptions.DuckDuckGoSearchException = DuckDuckGoSearchException
        package = types.ModuleType("duckduckgo_search")
        package.DDGS = object
        package.exceptions = exceptions
        sys.modules["duckduckgo_search"] = package
        sys.modules["duckduckgo_search.exceptions"] = exceptions


_install_duckduckgo_stub_if_missing()

FEEDS = Path(__file__).resolve().parent / "fixtures" / "feeds"
CONFIG_PATH = Path(__file__).resolve().parents[2] / "ai" / "config.yml"
FROZEN_TIME = datetime(2026, 12, 15, 18, 0, tzinfo=timezone.utc).timestamp()
FINEXTRA_ARTICLE = (
    "https://www.finextra.com/newsarticle/48893/monzo-hits-94bn-valuation-on-500m-raise"
)


def _http_response(status: int, text: str = "<html><article><p>Full article</p></article></html>"):
    response = MagicMock()
    response.status_code = status
    response.text = text
    if status >= 400:
        response.raise_for_status.side_effect = requests.HTTPError(
            f"{status} Error", response=response
        )
    else:
        response.raise_for_status.return_value = None
    return response


class _FeedResult:
    def __init__(self, status=None, entries=None, bozo_exception=None):
        self.status = status
        self.entries = entries or []
        self.bozo = bozo_exception is not None
        self.bozo_exception = bozo_exception
        self.feed = {}


class SourceFetchTests(unittest.TestCase):
    def setUp(self):
        tools._cache.clear()
        clear_observations()

    def test_saved_pymnts_sample_has_entries_despite_parse_warning(self):
        path = FEEDS / "pymnts_unescaped_ampersand.xml"
        parsed = feedparser.parse(str(path))
        self.assertTrue(parsed.bozo)
        self.assertIsNotNone(parsed.bozo_exception)
        self.assertGreaterEqual(len(parsed.entries), 1)
        self.assertIn("fee dispute", parsed.entries[0].get("title", ""))

    def test_rss_tool_accepts_pymnts_sample_with_parse_warning(self):
        with patch("ai.src.tools.time.time", return_value=FROZEN_TIME):
            output = rss_tool.invoke({
                "rss_feed_url": str(FEEDS / "pymnts_unescaped_ampersand.xml"),
            })
        self.assertIn("Banks and networks settle a fee dispute", output)
        self.assertIn("https://www.pymnts.com/news/banks-and-networks-settle-fee-dispute/", output)
        self.assertNotIn("Error reading RSS feed", output)

    def test_rss_tool_reads_saved_occ_and_ftc_samples(self):
        with patch("ai.src.tools.time.time", return_value=FROZEN_TIME):
            occ = rss_tool.invoke({"rss_feed_url": str(FEEDS / "occ_news_sample.xml")})
            ftc = rss_tool.invoke({"rss_feed_url": str(FEEDS / "ftc_press_sample.xml")})
        self.assertIn("OCC opens a stablecoin licensing window", occ)
        self.assertIn("https://www.occ.gov/news-issuances/news-releases/2026/nr-occ-2026-1.html", occ)
        self.assertIn("Rocket Money subscription claims", ftc)
        self.assertIn("https://www.ftc.gov/news-events/news/press-releases/2026/12/rocket-money-settlement", ftc)

    def test_blocked_ftc_feed_is_skipped_without_retry(self):
        blocked = _FeedResult(
            status=403,
            bozo_exception=type("SAXParseException", (Exception,), {})("not well-formed (invalid token)"),
        )
        with patch("ai.src.tools.feedparser.parse", return_value=blocked) as parse, \
                patch("ai.src.tools.time.sleep") as sleep:
            first = rss_tool.invoke({
                "rss_feed_url": "https://www.ftc.gov/feeds/press-release.xml",
            })
            second = rss_tool.invoke({
                "rss_feed_url": "https://www.ftc.gov/feeds/press-release.xml",
            })
        self.assertEqual(parse.call_count, 1)
        sleep.assert_not_called()
        self.assertEqual(first, second)
        self.assertIn("Feed unavailable (HTTP 403)", first)
        self.assertIn("Continue with other sources.", first)

    def test_feed_404_is_not_retried(self):
        missing = _FeedResult(status=404, bozo_exception=Exception("not xml"))
        with patch("ai.src.tools.feedparser.parse", return_value=missing) as parse, \
                patch("ai.src.tools.time.sleep") as sleep:
            output = rss_tool.invoke({"rss_feed_url": "https://www.occ.gov/missing.xml"})
        self.assertEqual(parse.call_count, 1)
        sleep.assert_not_called()
        self.assertIn("Feed unavailable (HTTP 404)", output)

    def test_parse_error_without_entries_is_not_retried(self):
        with patch("ai.src.tools.time.sleep") as sleep:
            output = rss_tool.invoke({
                "rss_feed_url": str(FEEDS / "broken_no_entries.xml"),
            })
        sleep.assert_not_called()
        self.assertIn("after 1 attempt", output)
        self.assertIn("Error reading RSS feed", output)

    def test_transient_feed_failure_still_retries(self):
        offline = _FeedResult(status=None, bozo_exception=TimeoutError("timed out"))
        with patch("ai.src.tools.feedparser.parse", return_value=offline) as parse, \
                patch("ai.src.tools.time.sleep") as sleep:
            output = rss_tool.invoke({"rss_feed_url": "https://example.com/feed.xml"})
        self.assertEqual(parse.call_count, 3)
        self.assertEqual(sleep.call_count, 2)
        self.assertIn("after 3 attempts", output)

    def test_http_503_html_parse_error_is_retried(self):
        """A gateway error page is not XML, but the status is transient."""
        unavailable = _FeedResult(
            status=503,
            bozo_exception=type("SAXParseException", (Exception,), {})(
                "not well-formed (invalid token)"
            ),
        )
        with patch("ai.src.tools.feedparser.parse", return_value=unavailable) as parse, \
                patch("ai.src.tools.time.sleep") as sleep:
            output = rss_tool.invoke({"rss_feed_url": "https://www.bankingdive.com/feeds/news/"})
        self.assertEqual(parse.call_count, 3)
        self.assertEqual(sleep.call_count, 2)
        self.assertIn("after 3 attempts", output)
        self.assertIn("HTTP 503", output)

    def test_scrape_403_uses_rss_evidence_and_does_not_retry(self):
        record_rss_entries(
            "https://www.finextra.com/rss/headlines.aspx",
            [{
                "title": "Monzo hits $9.4bn valuation on $500m raise",
                "link": FINEXTRA_ARTICLE + "?utm_medium=rssfinextra&utm_source=finextrafeed",
                "published": "Mon, 14 Dec 2026 09:00:00 GMT",
                "summary": "<p>Monzo raised $500 million at a $9.4 billion valuation.</p>",
            }],
            feed_title="Finextra",
        )
        response = _http_response(403)
        with patch.object(tools._session, "get", return_value=response) as get, \
                patch("ai.src.tools.time.sleep") as sleep:
            output = scrape_tool.invoke({"url": FINEXTRA_ARTICLE})
        self.assertEqual(get.call_count, 1)
        sleep.assert_not_called()
        self.assertIn("Using the RSS headline and summary as evidence.", output)
        self.assertIn("do not mention this fallback", output)
        self.assertIn("Monzo hits $9.4bn valuation on $500m raise", output)
        self.assertIn("raised $500 million", output)
        self.assertIn("Event date evidence: 2026-12-14", output)
        self.assertNotIn("<p>", output)

    def test_scrape_403_without_rss_evidence_is_not_cached_or_retried(self):
        response = _http_response(403)
        with patch.object(tools._session, "get", return_value=response) as get, \
                patch("ai.src.tools.time.sleep") as sleep:
            first = scrape_tool.invoke({"url": "https://www.theblock.co/news/example"})
            second = scrape_tool.invoke({"url": "https://www.theblock.co/news/example"})
        self.assertEqual(get.call_count, 2)
        sleep.assert_not_called()
        self.assertIn("HTTP 403 Forbidden", first)
        self.assertIn("HTTP 403 Forbidden", second)

    def test_scrape_404_is_not_retried(self):
        response = _http_response(404)
        with patch.object(tools._session, "get", return_value=response) as get, \
                patch("ai.src.tools.time.sleep") as sleep:
            output = scrape_tool.invoke({
                "url": "https://www.occ.gov/news-issuances/news-releases/2026/index-2026-news-releases.html",
            })
        self.assertEqual(get.call_count, 1)
        sleep.assert_not_called()
        self.assertIn("HTTP 404 Not Found", output)

    def test_scrape_server_error_still_retries(self):
        response = _http_response(503)
        with patch.object(tools._session, "get", return_value=response) as get, \
                patch("ai.src.tools.time.sleep") as sleep:
            output = scrape_tool.invoke({"url": "https://www.bankingdive.com/news/example/"})
        self.assertEqual(get.call_count, 3)
        self.assertEqual(sleep.call_count, 2)
        self.assertIn("after 3 attempts", output)

    def test_intermex_pages_are_not_fetched(self):
        with patch.object(tools._session, "get") as get:
            investor = scrape_tool.invoke({
                "url": "https://investors.intermexonline.com/news-releases",
            })
            marketing = scrape_tool.invoke({
                "url": "https://www.intermexonline.com/en-us/news",
            })
            renamed = scrape_tool.invoke({
                "url": "https://www.internationalmoneyexpress.com/investors",
            })
        get.assert_not_called()
        self.assertIn("Direct Intermex fetches are disabled", investor)
        self.assertIn("Direct Intermex fetches are disabled", marketing)
        self.assertIn("Direct Intermex fetches are disabled", renamed)

    def test_blocked_article_after_occ_feed_uses_saved_sample(self):
        with patch("ai.src.tools.time.time", return_value=FROZEN_TIME):
            rss_tool.invoke({"rss_feed_url": str(FEEDS / "occ_news_sample.xml")})
        response = _http_response(403)
        with patch.object(tools._session, "get", return_value=response) as get:
            output = scrape_tool.invoke({
                "url": "https://www.occ.gov/news-issuances/news-releases/2026/nr-occ-2026-1.html",
            })
        self.assertEqual(get.call_count, 1)
        self.assertIn("OCC opens a stablecoin licensing window", output)
        self.assertIn("Event date evidence: 2026-12-15", output)

    def test_config_adds_occ_and_optional_ftc_feeds(self):
        with open(CONFIG_PATH) as handle:
            config = yaml.safe_load(handle)
        by_url = {item["url"]: item for item in config["newsletters"]}
        self.assertEqual(
            by_url["https://www.occ.gov/rss/occ_news.xml"]["topic"],
            "OCC News Releases & Banking Supervision",
        )
        ftc = by_url["https://www.ftc.gov/feeds/press-release.xml"]
        self.assertEqual(ftc["on_failure"], "continue")
        rendered = format_news_source_line(ftc)
        self.assertIn("continue without it", rendered)
        self.assertNotIn("continue without it", format_news_source_line(by_url["https://www.occ.gov/rss/occ_news.xml"]))

    def test_source_rules_cover_blocked_publishers_and_intermex(self):
        self.assertIn("RSS headline and summary", SOURCE_FETCH_RULES)
        self.assertIn("403", SOURCE_FETCH_RULES)
        self.assertIn("404", SOURCE_FETCH_RULES)
        self.assertIn("OCC", SOURCE_FETCH_RULES)
        self.assertIn("FTC", SOURCE_FETCH_RULES)
        self.assertIn("intermexonline.com", SOURCE_FETCH_RULES)
        self.assertIn("Unconfirmed", SOURCE_FETCH_RULES)
        self.assertIn("feed-only verification", SOURCE_FETCH_RULES)
        self.assertIn("must not appear in published copy", SOURCE_FETCH_RULES)

    def test_serper_is_used_when_configured(self):
        response = _http_response(200)
        response.json.return_value = {
            "organic": [{
                "title": "OCC news",
                "link": "https://www.occ.gov/news/a",
                "snippet": "stablecoin licensing",
            }],
        }
        with patch.dict(os.environ, {"SERPER_API_KEY": "test-serper-key"}, clear=False), \
                patch.object(tools._session, "post", return_value=response) as post, \
                patch("duckduckgo_search.DDGS") as ddgs:
            output = search_tool.invoke({"query": "OCC stablecoin license"})
        ddgs.assert_not_called()
        self.assertIn("https://www.occ.gov/news/a", output)
        self.assertEqual(post.call_args.kwargs["headers"]["X-API-KEY"], "test-serper-key")
        self.assertNotIn("test-serper-key", output)

    def test_duckduckgo_backs_off_after_serper_failure(self):
        failed = _http_response(503)
        attempts = {"count": 0}

        class FakeDDGS:
            def __enter__(self):
                return self

            def __exit__(self, exc_type, exc, traceback):
                return False

            def text(self, query, max_results=10):
                attempts["count"] += 1
                if attempts["count"] < 3:
                    from duckduckgo_search.exceptions import RatelimitException
                    raise RatelimitException("https://duckduckgo.com/ 202 Ratelimit")
                return [{
                    "title": "Recovered result",
                    "href": "https://example.com/recovered",
                    "body": "after backoff",
                }]

        with patch.dict(os.environ, {"SERPER_API_KEY": "test-serper-key"}, clear=False), \
                patch.object(tools._session, "post", return_value=failed), \
                patch("duckduckgo_search.DDGS", FakeDDGS), \
                patch("ai.src.tools.time.sleep") as sleep:
            output = search_tool.invoke({"query": "Monzo funding round"})
        self.assertEqual(attempts["count"], 3)
        self.assertEqual(sleep.call_args_list[0].args[0], 1)
        self.assertEqual(sleep.call_args_list[1].args[0], 2)
        self.assertIn("https://example.com/recovered", output)
        self.assertNotIn("test-serper-key", output)

    def test_duckduckgo_non_rate_limit_is_not_retried(self):
        class FakeDDGS:
            def __enter__(self):
                return self

            def __exit__(self, exc_type, exc, traceback):
                return False

            def text(self, query, max_results=10):
                from duckduckgo_search.exceptions import DuckDuckGoSearchException
                raise DuckDuckGoSearchException("search failed")

        with patch.dict(os.environ, {"SERPER_API_KEY": ""}, clear=False), \
                patch("duckduckgo_search.DDGS", FakeDDGS), \
                patch("ai.src.tools.time.sleep") as sleep, \
                patch.object(tools._session, "post") as post:
            output = search_tool.invoke({"query": "payments news"})
        post.assert_not_called()
        sleep.assert_not_called()
        self.assertEqual(output, "Error searching: DuckDuckGo DuckDuckGoSearchException")


if __name__ == "__main__":
    unittest.main()
