# ai/src/tools.py

# This is the correct import for the stable LangChain environment we built.
from langchain_core.tools import tool
import time
import os
import re
from decimal import Decimal, InvalidOperation
from datetime import date, datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from typing import Dict, Tuple, List, Set, Optional
from urllib.parse import urlparse

import requests
from bs4 import BeautifulSoup
import feedparser
from openai import OpenAI

from .evidence_collector import get_observations, record_rss_entries

# Retry configuration
MAX_RETRIES = 3
RETRY_DELAY = 2  # seconds
# 403 and 404 do not change on an immediate retry. 403 is a block, 404 is a missing URL.
_TERMINAL_HTTP_STATUSES = {403, 404}
# An HTML error page from one of these statuses is not valid XML. feedparser
# reports that as a parse error, but the failure is transient and should be retried.
_TRANSIENT_HTTP_STATUSES = {408, 425, 429, 500, 502, 503, 504}
_SEARCH_BACKOFF_SECONDS = (1, 2, 4)
_SERPER_SEARCH_URL = "https://google.serper.dev/search"
_BROWSER_USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
)

# Shared with the researcher prompt so a blocked page is still usable evidence.
SOURCE_FETCH_RULES = "\n".join([
    "- If a feed fails or returns \"Feed unavailable\", note it and continue with other sources",
    "- Do not retry a URL that returned HTTP 403 or 404",
    "- When scrape_tool says it is using the RSS headline and summary as evidence, that text is the source evidence for the facts it states. Set Event date to a YYYY-MM-DD date: the RSS published date, unless the summary states a different event date. Do not write \"Unconfirmed\" only because the article HTML returned 403",
    "- Never write verification-process notes into a story or What's Hot description. \"feed-only verification\", \"primary-source verification\", \"requires verification\", \"unverified\" and \"unconfirmed\" are internal and must not appear in published copy",
    "- Do not guess OCC or FTC index pages. Read the OCC and FTC feeds in the source list. If the FTC feed is blocked, continue without FTC",
    "- Do not fetch intermexonline.com or other Intermex investor-relations pages. Those hosts are broken or blocked. Use the trade-press RSS item",
])


def _http_status(exc: BaseException) -> Optional[int]:
    response = getattr(exc, "response", None)
    status = getattr(response, "status_code", None)
    return status if isinstance(status, int) else None


def _public_error_detail(exc: BaseException) -> str:
    """Describe a fetch failure without including request headers or response bodies."""
    status = _http_status(exc)
    if status is not None:
        return f"HTTP {status}"
    return type(exc).__name__


def _format_search_results(results: list) -> str:
    return str(results) if results else "No results found."


def _serper_api_key() -> str:
    return os.environ.get("SERPER_API_KEY", "").strip()


def _search_serper(query: str) -> str:
    response = _session.post(
        _SERPER_SEARCH_URL,
        headers={
            "X-API-KEY": _serper_api_key(),
            "Content-Type": "application/json",
        },
        json={"q": query, "num": 10},
        timeout=15,
    )
    response.raise_for_status()
    payload = response.json()
    organic = payload.get("organic") or []
    results = [
        {
            "title": item.get("title", ""),
            "href": item.get("link", ""),
            "body": item.get("snippet", ""),
        }
        for item in organic
        if isinstance(item, dict) and item.get("link")
    ]
    return _format_search_results(results)


def _search_duckduckgo(query: str) -> str:
    """Search DuckDuckGo, backing off only when the response is a 202 rate limit."""
    # Lazy import keeps deterministic tests and non-search compiler jobs free
    # from the platform-specific browser-impersonation dependency.
    from duckduckgo_search import DDGS
    from duckduckgo_search.exceptions import RatelimitException

    last_error: Optional[BaseException] = None
    for attempt in range(MAX_RETRIES):
        try:
            with DDGS() as ddgs:
                results = [r for r in ddgs.text(query, max_results=10)]
            return _format_search_results(results)
        except RatelimitException as exc:
            last_error = exc
            if attempt >= MAX_RETRIES - 1:
                raise
            time.sleep(_SEARCH_BACKOFF_SECONDS[min(attempt, len(_SEARCH_BACKOFF_SECONDS) - 1)])
    raise last_error or RuntimeError("DuckDuckGo search failed")


@tool
def search_tool(query: str) -> str:
    """Searches the web. Uses Serper when configured, then DuckDuckGo with rate-limit backoff."""
    cached = _get_cached(("search", query))
    if cached is not None:
        return cached

    errors = []
    if _serper_api_key():
        try:
            output = _search_serper(query)
            _set_cached(("search", query), output)
            return output
        except Exception as exc:
            errors.append(f"Serper {_public_error_detail(exc)}")
    try:
        output = _search_duckduckgo(query)
        _set_cached(("search", query), output)
        return output
    except Exception as exc:
        errors.append(f"DuckDuckGo {_public_error_detail(exc)}")
        return "Error searching: " + "; ".join(errors)


def _hostname(url: str) -> str:
    parsed = urlparse(url if "://" in url else f"https://{url}")
    return (parsed.hostname or "").lower()


_DISABLED_DIRECT_FETCH_SUFFIXES = (
    "intermexonline.com",
    "internationalmoneyexpress.com",
)


def _intermex_fetch_disabled(url: str) -> bool:
    """Intermex investor-relations and news hosts fail closed from the pipeline."""
    host = _hostname(url)
    return any(
        host == suffix or host.endswith(f".{suffix}")
        for suffix in _DISABLED_DIRECT_FETCH_SUFFIXES
    )


def _find_rss_observation(url: str) -> Optional[dict]:
    target = _normalize_url(url)
    if not target:
        return None
    for observation in get_observations():
        if _normalize_url(observation.get("source_url", "")) == target:
            return observation
    return None


def _rss_evidence_for_url(url: str) -> Optional[str]:
    """Return the recorded RSS headline and summary when the article page is blocked."""
    observation = _find_rss_observation(url)
    if not observation:
        return None
    published_raw = str(observation.get("published") or "").strip()
    parsed = _parse_story_date(published_raw)
    summary = BeautifulSoup(
        str(observation.get("summary") or ""), "lxml"
    ).get_text(strip=True)[:1000]
    lines = [
        "Article page returned HTTP 403. Using the RSS headline and summary as evidence.",
        "Internal evidence only: do not mention this fallback, feed-only verification, "
        "or any verification caveat in published copy.",
        f"Title: {observation.get('title') or 'N/A'}",
        f"Link: {observation.get('source_url') or url}",
        f"Published: {published_raw or 'N/A'}",
        f"Summary: {summary}",
    ]
    if parsed is not None:
        lines.append(
            "Event date evidence: "
            f"{parsed.date().isoformat()}. Use this YYYY-MM-DD as the event date "
            "unless the summary states a different event date."
        )
    return "\n".join(lines)


@tool
def scrape_tool(url: str) -> str:
    """Scrapes a webpage. HTTP 403 falls back to RSS evidence. 403 and 404 are not retried."""
    cached = _get_cached(("scrape", url))
    if cached is not None:
        return cached

    if _intermex_fetch_disabled(url):
        evidence = _rss_evidence_for_url(url)
        output = (
            "Direct Intermex fetches are disabled. intermexonline.com investor-relations "
            "and news pages are broken or blocked. Use the trade-press RSS headline and "
            "summary instead of guessing an Intermex URL."
        )
        if evidence:
            output = f"{output}\n{evidence}"
        _set_cached(("scrape", url), output)
        return output

    headers = {"User-Agent": _BROWSER_USER_AGENT}
    last_error = None
    for attempt in range(MAX_RETRIES):
        try:
            response = _session.get(url, headers=headers, timeout=10)
            response.raise_for_status()

            soup = BeautifulSoup(response.text, 'lxml')
            for tag in soup(['script', 'style', 'nav', 'footer', 'header']):
                tag.decompose()
            # Increased from 4000 to 12000 chars to capture full article content
            # 12000 chars ≈ 3000 tokens, prevents losing critical details at end of articles
            output = soup.get_text(strip=True)[:12000]
            _set_cached(("scrape", url), output)
            return output

        except Exception as exc:
            last_error = exc
            status = _http_status(exc)
            if status == 403:
                evidence = _rss_evidence_for_url(url)
                if evidence:
                    _set_cached(("scrape", url), evidence)
                    return evidence
                return f"Error scraping {url}: HTTP 403 Forbidden"
            if status == 404:
                return f"Error scraping {url}: HTTP 404 Not Found"
            if attempt < MAX_RETRIES - 1:
                time.sleep(RETRY_DELAY)
                continue

    return f"Error scraping {url} after {MAX_RETRIES} attempts: {last_error}"


def _feed_status(feed) -> Optional[int]:
    status = getattr(feed, "status", None)
    return status if isinstance(status, int) else None


class _TransientFeedFailure(Exception):
    """A feed host returned a retryable HTTP status, often with a non-XML body."""


def _is_parse_error(exc: BaseException) -> bool:
    name = type(exc).__name__.lower()
    return "parse" in name or "sax" in name


def _render_rss_entries(rss_feed_url: str, feed, entries: list) -> str:
    # Increased from 10 to 15 entries to capture more stories from high-volume feeds
    # Prevents missing important stories from feeds that publish 20+ articles/day
    recent = _filter_recent_entries(entries, hours=48)[:15]
    if not recent:
        return f"No recent articles found in {rss_feed_url}"

    record_rss_entries(
        rss_feed_url,
        recent,
        feed_title=str(feed.feed.get("title", "") or ""),
    )
    summaries = [
        # Truncate summary to 1000 chars to prevent runaway RSS feeds that include full article text
        # This prevents token overflow while preserving key information
        f"Title: {e.get('title', 'N/A')}\n"
        f"Link: {e.get('link', 'N/A')}\n"
        f"Published: {e.get('published', e.get('updated', 'N/A'))}\n"
        f"Summary: {BeautifulSoup(e.get('summary', ''), 'lxml').get_text(strip=True)[:1000]}"
        for e in recent
    ]
    return "\n\n".join(summaries)


@tool
def rss_tool(rss_feed_url: str) -> str:
    """Fetches articles from an RSS feed. Parse warnings are kept when entries exist."""
    cached = _get_cached(("rss", rss_feed_url))
    if cached is not None:
        return cached

    # Retry transient failures only. A 403/404 or a parse error with no entries
    # will not succeed on an immediate repeat.
    last_error = None
    for attempt in range(MAX_RETRIES):
        try:
            feed = feedparser.parse(rss_feed_url)
            entries = list(getattr(feed, "entries", None) or [])
            status = _feed_status(feed)
            if not entries and status in _TERMINAL_HTTP_STATUSES:
                output = (
                    f"Feed unavailable (HTTP {status}) for {rss_feed_url}. "
                    "Continue with other sources."
                )
                _set_cached(("rss", rss_feed_url), output)
                return output
            if not entries and status in _TRANSIENT_HTTP_STATUSES:
                raise _TransientFeedFailure(f"HTTP {status}")
            if not entries:
                bozo = getattr(feed, "bozo_exception", None)
                if bozo is not None:
                    raise bozo
                return f"No recent articles found in {rss_feed_url}"

            # feedparser sets bozo_exception for warnings such as an unescaped
            # ampersand. PYMNTS still returns its entries in that case.
            output = _render_rss_entries(rss_feed_url, feed, entries)
            if output.startswith("No recent articles found"):
                return output
            _set_cached(("rss", rss_feed_url), output)
            return output

        except Exception as exc:
            last_error = exc
            if _is_parse_error(exc) or attempt >= MAX_RETRIES - 1:
                attempts = attempt + 1
                attempt_word = "attempt" if attempts == 1 else "attempts"
                return (
                    f"Error reading RSS feed {rss_feed_url} after {attempts} "
                    f"{attempt_word}: {last_error}"
                )
            time.sleep(RETRY_DELAY)

    return f"Error reading RSS feed {rss_feed_url} after {MAX_RETRIES} attempts: {last_error}"


_CACHE_TTL_SECONDS = 6 * 60 * 60
_cache: Dict[Tuple[str, str], Tuple[float, str]] = {}
_session = requests.Session()


UNVERIFIED_OUTPUT_MARKERS = (
    "article text was not supplied",
    "source material was not supplied",
    "could not be verified",
    "remain unverified",
    "remains unverified",
    "remain unconfirmed",
    "remains unconfirmed",
)


def unverified_output_errors(stories):
    """Return publish-blocking source-verification caveats in final stories."""
    errors = []
    for index, story in enumerate(stories or []):
        title = str(story.get("title", ""))
        body = str(story.get("body", ""))
        combined = f"{title} {body}".lower()
        marker = next((item for item in UNVERIFIED_OUTPUT_MARKERS if item in combined), None)
        if "unverified" in title.lower() or "unconfirmed" in title.lower():
            marker = marker or "unverified headline"
        if is_generic_source_url(story):
            marker = marker or "generic source landing page"
        if marker:
            errors.append(f"story {index + 1} contains publish caveat: {marker}")
    return errors


# Clauses the researcher uses to record its own source check. These are not
# facts about a product called "verification" (caller verification, verification
# of payee, and similar stay in the copy).
_CLAUSE_SPLIT = re.compile(r"\s*;\s*|(?<=[.!?])\s+")
_INTERNAL_NOTE_RE = re.compile(
    r"(?:"
    r"feed[-\s]?only\s+verification"
    r"|primary[-\s]?source\s+verification"
    r"|\b(?:require|requires|requiring|required)\b(?:\s+\S+){0,6}\s+verification\b"
    r"|\b(?:remain|remains|remained)\s+un(?:verified|confirmed)\b"
    r"|\bcompletion\s+un(?:verified|confirmed)\b"
    r"|\bcould\s+not\s+be\s+(?:fully\s+)?(?:verified|confirmed)\b"
    r"|\b(?:article\s+text|source\s+material)\s+was\s+not\s+supplied\b"
    r"|\bnot\s+supplied\s+for\s+verification\b"
    r"|\b(?:unverified|unconfirmed)\b"
    r"|\beditorial\s+note\b"
    r"|\bverification\s+(?:caveat|note)\b"
    r"|\bpublication\s+hold\b"
    r")",
    re.IGNORECASE,
)


def _without_internal_note(clause: str) -> str:
    """Drop an internal note from one clause, keeping a factual head when present."""
    text = clause.strip()
    if not text or not _INTERNAL_NOTE_RE.search(text):
        return text
    text = re.sub(
        r"\s*\([^()]*\)",
        lambda match: "" if _INTERNAL_NOTE_RE.search(match.group(0)) else match.group(0),
        text,
    ).strip()
    if text and not _INTERNAL_NOTE_RE.search(text):
        return text
    if "," in text:
        head, tail = text.rsplit(",", 1)
        if head.strip() and not _INTERNAL_NOTE_RE.search(head) and _INTERNAL_NOTE_RE.search(tail):
            return head.strip()
    return ""


def strip_internal_notes(text: str) -> str:
    """Remove internal verification notes from reader-facing copy.

    Product language such as "caller verification" is left untouched.
    Copy with no internal note is returned unchanged.
    """
    if not isinstance(text, str) or not text:
        return text if isinstance(text, str) else ""
    if not _INTERNAL_NOTE_RE.search(text):
        return text

    raw = text.strip()
    chunks = _CLAUSE_SPLIT.split(raw)
    separators = _CLAUSE_SPLIT.findall(raw)
    kept: List[str] = []
    seps_before: List[str] = []
    for index, chunk in enumerate(chunks):
        cleaned = _without_internal_note(chunk)
        if not cleaned:
            continue
        if kept:
            separator = separators[index - 1] if index > 0 and index - 1 < len(separators) else " "
            seps_before.append("; " if ";" in separator else " ")
        kept.append(cleaned)

    if not kept:
        return ""

    rebuilt = kept[0]
    for separator, chunk in zip(seps_before, kept[1:]):
        if separator == " " and rebuilt[-1] not in ".!?":
            rebuilt += "."
        rebuilt += separator + chunk

    rebuilt = re.sub(r"\s+", " ", rebuilt).strip(" ;")
    rebuilt = re.sub(r"\s+([,.;:!?])", r"\1", rebuilt)
    if rebuilt and rebuilt[-1] not in ".!?":
        rebuilt += "."
    return rebuilt


def sanitize_published_newsletter(newsletter: dict) -> dict:
    """Strip internal notes from every reader-facing field of a newsletter.

    What's Hot is included because that section bypasses the writer and editor.
    Items whose description is only an internal note are dropped.
    """
    if not isinstance(newsletter, dict):
        return newsletter

    if isinstance(newsletter.get("news"), list):
        news = []
        for story in newsletter["news"]:
            if not isinstance(story, dict):
                news.append(story)
                continue
            cleaned = dict(story)
            cleaned["title"] = strip_internal_notes(str(story.get("title") or ""))
            cleaned["body"] = strip_internal_notes(str(story.get("body") or ""))
            news.append(cleaned)
        newsletter["news"] = news

    perspective = newsletter.get("perspective")
    if isinstance(perspective, str):
        newsletter["perspective"] = strip_internal_notes(perspective)

    curiosity = newsletter.get("curiosity")
    if isinstance(curiosity, dict):
        if isinstance(curiosity.get("text"), str):
            curiosity["text"] = strip_internal_notes(curiosity["text"])
    elif isinstance(curiosity, str):
        newsletter["curiosity"] = strip_internal_notes(curiosity)

    if isinstance(newsletter.get("whats_hot"), list):
        hot = []
        for item in newsletter["whats_hot"]:
            if not isinstance(item, dict):
                continue
            cleaned = dict(item)
            cleaned["description"] = strip_internal_notes(str(item.get("description") or ""))
            if cleaned["description"].strip():
                hot.append(cleaned)
        newsletter["whats_hot"] = hot

    return newsletter


def _get_cached(key: Tuple[str, str]) -> str | None:
    cached = _cache.get(key)
    if not cached:
        return None
    timestamp, value = cached
    if (time.time() - timestamp) > _CACHE_TTL_SECONDS:
        _cache.pop(key, None)
        return None
    return value


def _set_cached(key: Tuple[str, str], value: str) -> None:
    _cache[key] = (time.time(), value)


def _filter_recent_entries(entries, hours: int) -> list:
    """Filter RSS entries to only include recent ones within specified hours."""
    cutoff = time.time() - (hours * 60 * 60)
    recent = []
    for entry in entries:
        published = entry.get("published_parsed") or entry.get("updated_parsed")
        if published:
            published_ts = time.mktime(published)
            if published_ts >= cutoff:
                recent.append(entry)
    return recent


def _parse_story_date(value) -> Optional[datetime]:
    """Parse normalized story dates plus common RSS/HTTP date strings."""
    if not value:
        return None
    if isinstance(value, datetime):
        parsed = value
    elif isinstance(value, date):
        parsed = datetime.combine(value, datetime.min.time())
    else:
        raw = str(value).strip()
        if not raw:
            return None
        parsed = None
        for candidate in (raw, raw.replace("Z", "+00:00")):
            try:
                parsed = datetime.fromisoformat(candidate)
                break
            except ValueError:
                continue
        if parsed is None:
            for date_format in ("%B %d, %Y", "%b %d, %Y"):
                try:
                    parsed = datetime.strptime(raw, date_format)
                    break
                except ValueError:
                    continue
        if parsed is None:
            try:
                parsed = parsedate_to_datetime(raw)
            except (TypeError, ValueError, OverflowError):
                return None
    if parsed.tzinfo is None:
        return parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


def _calculate_similarity(text1: str, text2: str) -> float:
    """
    Calculate similarity between two texts using a simple word overlap metric.
    Returns a score between 0 (completely different) and 1 (identical).
    """
    words1 = _tokenize_words(text1)
    words2 = _tokenize_words(text2)

    if not words1 or not words2:
        return 0.0

    intersection = words1.intersection(words2)
    union = words1.union(words2)

    return len(intersection) / len(union) if union else 0.0


def _tokenize_words(text: str) -> Set[str]:
    """Tokenize text into lowercase alphanumeric words for robust similarity checks."""
    if not text:
        return set()
    return set(re.findall(r"\b[a-z0-9]+\b", text.lower()))


# =============================================================================
# HYBRID DEDUPLICATION SYSTEM
# Combines: 1) Entity extraction, 2) Word similarity, 3) Semantic embeddings
# =============================================================================

# Known payments/fintech companies for entity extraction
# This list covers major players; entities not in this list are extracted via pattern matching
KNOWN_COMPANIES = {
    # Card networks & processors
    "visa", "mastercard", "american express", "amex", "discover", "jcb", "unionpay",
    "fiserv", "fis", "global payments", "worldpay", "adyen", "stripe", "square", "block",
    "paypal", "venmo", "braintree", "checkout.com", "mollie", "razorpay", "payu",
    # Banks
    "jpmorgan", "jp morgan", "chase", "bank of america", "wells fargo", "citibank", "citi",
    "capital one", "goldman sachs", "morgan stanley", "hsbc", "barclays", "bnp paribas",
    "deutsche bank", "santander", "ing", "revolut", "monzo", "n26", "chime", "nubank",
    # BNPL
    "klarna", "affirm", "afterpay", "clearpay", "sezzle", "zip", "splitit",
    # Crypto/blockchain
    "coinbase", "binance", "kraken", "circle", "ripple", "chainalysis", "fireblocks",
    # B2B / spend management
    "brex", "ramp", "airbase", "divvy", "coupa", "bill.com", "tipalti", "melio",
    # Infrastructure
    "plaid", "mx", "yodlee", "finicity", "tink", "truelayer", "marqeta", "galileo",
    "synapse", "unit", "treasury prime", "column", "increase", "modern treasury",
    # Other notable
    "apple", "google", "amazon", "meta", "microsoft", "shopify", "toast", "lightspeed",
    "clover", "zettle", "sumup", "paytm", "phonepe", "grab", "gojek", "mercado pago",
}

# Event type patterns for extraction
EVENT_PATTERNS = {
    "acquisition": r"\b(acqui(?:res?|red?|sition)|buy(?:s|ing)?|bought|purchase[sd]?|take(?:s|ing)?\s+over|takeover)\b",
    "merger": r"\b(merg(?:es?|ed?|ing|er)|combin(?:es?|ed?|ing))\b",
    "partnership": r"\b(partner(?:s|ed|ship|ing)?|collaborat(?:es?|ed?|ion|ing)|team(?:s|ed|ing)?\s+(?:up|with)|alliance|joint\s+venture)\b",
    "launch": r"\b(launch(?:es|ed|ing)?|introduc(?:es?|ed?|ing)|unveil(?:s|ed|ing)?|roll(?:s|ed|ing)?\s+out|debut(?:s|ed|ing)?|announce[sd]?\s+(?:new|a\s+new))\b",
    "funding": r"\b(rais(?:es?|ed?|ing)|secur(?:es?|ed?|ing)|funding|series\s+[a-z]|seed\s+round|investment|invest(?:s|ed|ing)?)\b",
    "ipo": r"\b(ipo|initial\s+public\s+offering|go(?:es|ing)?\s+public|public\s+listing)\b",
    "expansion": r"\b(expand(?:s|ed|ing)?|expansion|enter(?:s|ed|ing)?|growth|grow(?:s|ing)?|scale[sd]?|scaling)\b",
    "regulation": r"\b(regulat(?:es?|ed?|ion|ory|ing)|compliance|fine[sd]?|penalt(?:y|ies)|enforcement|licens(?:e[sd]?|ing)|approv(?:es?|ed?|al|ing))\b",
    "security_incident": r"\b(security incident|hack(?:ed)?|breach|heist|cyberattack|cyber attack|exploit|unauthori[sz]ed outflows?|suspicious outflows?)\b",
}


def _extract_entities(text: str) -> Dict[str, Set[str]]:
    """
    Extract key entities from text: companies and event types.

    Returns:
        Dict with 'companies' (set of company names) and 'events' (set of event types)
    """
    text_lower = text.lower()

    # Extract known companies
    companies = set()
    for company in KNOWN_COMPANIES:
        # Use word boundary matching for accurate detection
        pattern = r'\b' + re.escape(company) + r'\b'
        if re.search(pattern, text_lower):
            companies.add(company)

    # Extract event types
    events = set()
    for event_type, pattern in EVENT_PATTERNS.items():
        if re.search(pattern, text_lower, re.IGNORECASE):
            events.add(event_type)

    return {"companies": companies, "events": events}


def _entities_overlap(entities1: Dict[str, Set[str]], entities2: Dict[str, Set[str]]) -> Tuple[bool, str, bool]:
    """
    Check if two entity sets indicate the same story.

    Returns:
        Tuple of (is_same_story: bool, reason: str, high_confidence: bool)
        - high_confidence=True means entity match alone is sufficient (no similarity check needed)
    """
    companies1 = entities1.get("companies", set())
    companies2 = entities2.get("companies", set())
    events1 = entities1.get("events", set())
    events2 = entities2.get("events", set())

    # Find overlapping companies and events
    common_companies = companies1.intersection(companies2)
    common_events = events1.intersection(events2)

    # High-confidence events that are unlikely to repeat with same companies
    high_confidence_events = {"acquisition", "merger", "ipo"}

    # Rule: If 2+ companies overlap AND high-confidence event -> HIGH CONFIDENCE DUPLICATE
    # Example: "Capital One acquires Brex" - this specific acquisition only happens once
    if len(common_companies) >= 2 and common_events.intersection(high_confidence_events):
        return True, f"Same companies ({common_companies}) + high-confidence event ({common_events.intersection(high_confidence_events)})", True

    # Rule: If 2+ companies overlap -> needs similarity check (with or without a recognized event type)
    # This catches stories where the verb isn't in our event patterns, e.g. "Santander and Mastercard
    # Complete Europe's First Live Agentic AI Transaction" — "complete" isn't acquisition/merger/etc.
    if len(common_companies) >= 2:
        event_note = f"+ same event ({common_events})" if common_events else "(no recognized event type)"
        return True, f"Same companies ({common_companies}) {event_note}", False

    # Rule: If 1 company + specific event -> needs similarity check
    specific_events = {"acquisition", "merger", "ipo", "funding"}
    if len(common_companies) >= 1 and common_events.intersection(specific_events):
        return True, f"Company ({common_companies}) + specific event ({common_events})", False

    return False, "No significant entity overlap", False


# Embedding cache to avoid redundant API calls
_embedding_cache: Dict[str, List[float]] = {}
_openai_client: Optional[OpenAI] = None


def _get_openai_client() -> OpenAI:
    """Get or create OpenAI client."""
    global _openai_client
    if _openai_client is None:
        _openai_client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))
    return _openai_client


def _get_embedding(text: str) -> List[float]:
    """
    Get embedding vector for text using OpenAI's text-embedding-3-small.
    Uses caching to avoid redundant API calls.
    """
    # Create a cache key from first 500 chars (sufficient for dedup purposes)
    cache_key = text[:500]

    if cache_key in _embedding_cache:
        return _embedding_cache[cache_key]

    try:
        client = _get_openai_client()
        response = client.embeddings.create(
            model="text-embedding-3-small",
            input=text[:8000]  # Model limit is 8191 tokens
        )
        embedding = response.data[0].embedding
        _embedding_cache[cache_key] = embedding
        return embedding
    except Exception as e:
        print(f"⚠️ Embedding API error: {e}")
        return []


def _cosine_similarity(vec1: List[float], vec2: List[float]) -> float:
    """Calculate cosine similarity between two vectors."""
    if not vec1 or not vec2 or len(vec1) != len(vec2):
        return 0.0

    dot_product = sum(a * b for a, b in zip(vec1, vec2))
    magnitude1 = sum(a * a for a in vec1) ** 0.5
    magnitude2 = sum(b * b for b in vec2) ** 0.5

    if magnitude1 == 0 or magnitude2 == 0:
        return 0.0

    return dot_product / (magnitude1 * magnitude2)


def _calculate_embedding_similarity(text1: str, text2: str) -> float:
    """Calculate semantic similarity using embeddings."""
    emb1 = _get_embedding(text1)
    emb2 = _get_embedding(text2)
    return _cosine_similarity(emb1, emb2)


def is_duplicate_hybrid(
    story1_text: str,
    story2_text: str,
    word_threshold: float = 0.3,
    embedding_threshold: float = 0.8,
    use_embeddings: bool = True
) -> Tuple[bool, Dict]:
    """
    Hybrid duplicate detection combining entities, word similarity, and embeddings.

    Logic:
    - HIGH CONFIDENCE: If 2+ companies + acquisition/merger/ipo -> duplicate (no similarity needed)
      Example: "Capital One acquires Brex" - this specific event only happens once
    - MEDIUM CONFIDENCE: If entities match, check word OR embedding similarity
    - LOW/NO MATCH: Use strict word-only threshold (60%)

    Args:
        story1_text: Full text of first story (title + body)
        story2_text: Full text of second story (title + body)
        word_threshold: Jaccard similarity threshold when entities match (medium confidence)
        embedding_threshold: Cosine similarity threshold when entities match
        use_embeddings: Whether to use embedding similarity (can disable for speed)

    Returns:
        Tuple of (is_duplicate: bool, debug_info: dict)
    """
    debug_info = {
        "entities1": {},
        "entities2": {},
        "entity_match": False,
        "high_confidence": False,
        "entity_reason": "",
        "word_similarity": 0.0,
        "embedding_similarity": None,
        "decision_reason": ""
    }

    # Step 1: Extract entities
    entities1 = _extract_entities(story1_text)
    entities2 = _extract_entities(story2_text)
    debug_info["entities1"] = {k: list(v) for k, v in entities1.items()}
    debug_info["entities2"] = {k: list(v) for k, v in entities2.items()}

    # Step 2: Check entity overlap
    entity_match, entity_reason, high_confidence = _entities_overlap(entities1, entities2)
    debug_info["entity_match"] = entity_match
    debug_info["high_confidence"] = high_confidence
    debug_info["entity_reason"] = entity_reason

    # Step 3: Calculate word similarity
    word_sim = _calculate_similarity(story1_text, story2_text)
    debug_info["word_similarity"] = round(word_sim, 3)

    # HIGH CONFIDENCE: Entity match alone is sufficient
    # Example: Two stories about "Capital One acquires Brex" - same companies + acquisition
    if entity_match and high_confidence:
        debug_info["decision_reason"] = f"High-confidence entity match: {entity_reason}"
        return True, debug_info

    # If no entity match, use stricter word-only threshold (original behavior)
    if not entity_match:
        if word_sim > 0.6:  # Original threshold
            debug_info["decision_reason"] = f"No entity match, but high word similarity ({word_sim:.1%})"
            return True, debug_info
        debug_info["decision_reason"] = f"No entity match, low word similarity ({word_sim:.1%})"
        return False, debug_info

    # MEDIUM CONFIDENCE: Entity match found - use relaxed thresholds

    # Check word similarity first (cheaper)
    if word_sim > word_threshold:
        debug_info["decision_reason"] = f"Entity match + word similarity ({word_sim:.1%} > {word_threshold:.0%})"
        return True, debug_info

    # Check embedding similarity if enabled
    if use_embeddings:
        emb_sim = _calculate_embedding_similarity(story1_text, story2_text)
        debug_info["embedding_similarity"] = round(emb_sim, 3)

        if emb_sim > embedding_threshold:
            debug_info["decision_reason"] = f"Entity match + embedding similarity ({emb_sim:.1%} > {embedding_threshold:.0%})"
            return True, debug_info

    debug_info["decision_reason"] = f"Entity match but similarities below thresholds (word={word_sim:.1%}, emb={debug_info.get('embedding_similarity', 'N/A')})"
    return False, debug_info


def deduplicate_stories(stories: list, similarity_threshold: float = 0.4) -> list:
    """
    Remove duplicate or highly similar stories from a list.
    Each story should be a dict with 'title' and optionally 'summary' or 'body'.
    Returns deduplicated list of stories.
    """
    if not stories:
        return []

    deduplicated = []
    seen_story_texts = []

    for story in stories:
        story_text = _story_text(story)

        # Check against already seen stories
        is_duplicate = False
        for seen_text in seen_story_texts:
            similarity = _calculate_similarity(story_text, seen_text)
            if similarity > similarity_threshold:
                is_duplicate = True
                break

        if not is_duplicate:
            deduplicated.append(story)
            seen_story_texts.append(story_text)

    return deduplicated


def _normalize_url(url: str) -> str:
    """Normalize a URL for comparison by stripping protocol, www, trailing slashes, and query params."""
    if not url:
        return ""
    url = url.strip().lower()
    # Strip protocol
    for prefix in ("https://", "http://"):
        if url.startswith(prefix):
            url = url[len(prefix):]
    # Strip www.
    if url.startswith("www."):
        url = url[4:]
    # Strip query params and fragments
    url = url.split("?")[0].split("#")[0]
    # Strip trailing slash
    url = url.rstrip("/")
    return url


DEFAULT_SOURCE_RANKING = {
    "official_domains": [
        "gov", "gov.uk", "europa.eu", "fca.org.uk", "bankofengland.co.uk",
        "ecb.europa.eu", "bis.org",
    ],
    "tiers": [
        {
            "tier": 1,
            "domains": [
                "ft.com", "reuters.com", "bloomberg.com", "apnews.com",
                "wsj.com", "economist.com",
            ],
        },
        {
            "tier": 2,
            "domains": [
                "bankingdive.com", "finextra.com", "pymnts.com", "theblock.co",
                "techcrunch.com", "sifted.eu", "crunchbase.com",
            ],
        },
    ],
    "default_tier": 3,
}


_EVENT_TEXT_ALIASES = {
    r"\bbofa\b": "bank of america",
    r"\bbank of america corp(?:oration)?\b": "bank of america",
    r"\baml\b": "money laundering",
    r"\banti[- ]money laundering\b": "money laundering",
    r"\bbsa\b": "bank secrecy act",
    r"\b(?:hack(?:ed)?|breach|heist|cyberattack|cyber attack|exploit)\b": "security incident",
    r"\b(?:unauthori[sz]ed|suspicious) outflows?\b": "security incident outflows",
}

_REGULATOR_ALIASES = {
    "occ": (r"\bocc\b", r"office of the comptroller of the currency"),
    "fincen": (r"\bfincen\b", r"financial crimes enforcement network"),
    "ofac": (r"\bofac\b", r"office of foreign assets control"),
    "sec": (r"\bsec\b", r"securities and exchange commission"),
    "ftc": (r"\bftc\b", r"federal trade commission"),
    "fca": (r"\bfca\b", r"financial conduct authority"),
    "cfpb": (r"\bcfpb\b", r"consumer financial protection bureau"),
}

_MONEY_RE = re.compile(
    r"\$\s*(\d+(?:\.\d+)?)\s*(trillion|tn|billion|bn|million|mn|[tbm])?\b",
    re.IGNORECASE,
)


def _source_domain(story: dict) -> str:
    """Return the registrable-looking hostname used for deterministic source ranking."""
    raw_url = _story_source_url(story)
    if not raw_url:
        return ""
    parsed = urlparse(raw_url if "://" in raw_url else f"https://{raw_url}")
    domain = (parsed.hostname or "").lower()
    return domain[4:] if domain.startswith("www.") else domain


def _domain_matches(domain: str, configured_domain: str) -> bool:
    configured = configured_domain.lower().lstrip("*.")
    if configured == "gov":
        return domain.endswith(".gov")
    return domain == configured or domain.endswith(f".{configured}")


_GENERIC_SOURCE_PATHS = {
    "",
    "/",
    "/news",
    "/press",
    "/press/",
    "/media",
    "/news/press-releases",
    "/news/press-releases/",
}


def is_generic_source_url(story: dict) -> bool:
    """Return True for landing/index pages that do not identify an article."""
    raw_url = _story_source_url(story)
    if not raw_url:
        return True
    parsed = urlparse(raw_url if "://" in raw_url else f"https://{raw_url}")
    return parsed.path.lower() in _GENERIC_SOURCE_PATHS


def source_authority_tier(story: dict, ranking: Optional[dict] = None) -> int:
    """Return a deterministic source tier. Lower numbers are more authoritative."""
    config = ranking or DEFAULT_SOURCE_RANKING
    domain = _source_domain(story)
    if not domain:
        return int(config.get("default_tier", 3)) + 1
    if is_generic_source_url(story):
        return int(config.get("default_tier", 3)) + 1

    for configured_domain in config.get("official_domains", []):
        if _domain_matches(domain, configured_domain):
            return 0

    for tier_config in sorted(config.get("tiers", []), key=lambda item: int(item.get("tier", 99))):
        for configured_domain in tier_config.get("domains", []):
            if _domain_matches(domain, configured_domain):
                return int(tier_config.get("tier", 99))

    return int(config.get("default_tier", 3))


def _canonical_event_text(story: dict) -> str:
    text = _story_text(story).lower()
    for pattern, replacement in _EVENT_TEXT_ALIASES.items():
        text = re.sub(pattern, replacement, text)
    return re.sub(r"[^a-z0-9$]+", " ", text).strip()


def _same_event(story1: dict, story2: dict) -> bool:
    """Conservatively decide whether two current-run candidates describe the same event."""
    source_group1 = story1.get("_source_group")
    source_group2 = story2.get("_source_group")
    if source_group1 and source_group1 == source_group2:
        return True

    url1 = _normalize_url(_story_source_url(story1))
    url2 = _normalize_url(_story_source_url(story2))
    if url1 and url1 == url2:
        return True

    event_date1 = _parse_story_date(story1.get("event_date"))
    event_date2 = _parse_story_date(story2.get("event_date"))
    if event_date1 and event_date2 and abs((event_date1.date() - event_date2.date()).days) > 1:
        return False

    text1 = _canonical_event_text(story1)
    text2 = _canonical_event_text(story2)
    entities1 = _extract_entities(text1)
    entities2 = _extract_entities(text2)
    common_companies = entities1["companies"] & entities2["companies"]
    common_events = entities1["events"] & entities2["events"]
    if not common_companies or not common_events:
        return False

    title1 = _canonical_event_text({"title": story1.get("title", "")})
    title2 = _canonical_event_text({"title": story2.get("title", "")})
    title_similarity = _calculate_similarity(title1, title2)
    body_similarity = _calculate_similarity(text1, text2)
    if "security_incident" in common_events:
        amounts = sorted(
            _headline_money_values(story1) | _headline_money_values(story2)
        )
        if len(amounts) >= 2 and amounts[-1] / max(amounts[0], 1) <= 1.25:
            return True
        return title_similarity >= 0.14 or body_similarity >= 0.12
    return title_similarity >= 0.22 or body_similarity >= 0.16


def _candidate_from_source(parent: dict, source: dict) -> dict:
    candidate = dict(parent)
    candidate["source_name"] = source.get("name", "")
    candidate["source_url"] = source.get("url", "")
    if source.get("title"):
        candidate["title"] = source["title"]
    if source.get("body") or source.get("summary"):
        candidate["body"] = source.get("body", source.get("summary", ""))
    candidate["source_published_at"] = source.get(
        "published_at", source.get("publication_date", "")
    )
    candidate.pop("source_candidates", None)
    return candidate


def _event_alignment_bucket(story: dict) -> int:
    """Prefer sources that actually report the dated event over older background."""
    event_date = _parse_story_date(story.get("event_date"))
    source_date = _parse_story_date(
        story.get("source_published_at", story.get("publication_date"))
    )
    if event_date and source_date:
        lag_days = (event_date.date() - source_date.date()).days
        return 0 if lag_days <= 1 else 2
    return 1


def _source_sort_key(story: dict, ranking: Optional[dict] = None) -> tuple:
    """Stable ordering: specific article, event alignment, authority, evidence and URL."""
    body = story.get("body", story.get("summary", "")) or ""
    score = float(story.get("final_score", 0) or 0)
    return (
        1 if is_generic_source_url(story) else 0,
        _event_alignment_bucket(story),
        source_authority_tier(story, ranking),
        -len(_tokenize_words(body)),
        -score,
        _normalize_url(_story_source_url(story)),
    )


def _source_audit_record(story: dict, ranking: Optional[dict] = None) -> dict:
    record = {
        "name": story.get("source_name", ""),
        "url": _story_source_url(story),
        "tier": source_authority_tier(story, ranking),
    }
    published_at = story.get("source_published_at", "")
    if published_at:
        record["published_at"] = published_at
    return record


def _headline_money_values(story: dict) -> Set[float]:
    values = set()
    for amount, suffix in _MONEY_RE.findall(story.get("title", "") or ""):
        multiplier = {
            "trillion": 1_000_000_000_000,
            "tn": 1_000_000_000_000,
            "t": 1_000_000_000_000,
            "billion": 1_000_000_000,
            "bn": 1_000_000_000,
            "b": 1_000_000_000,
            "million": 1_000_000,
            "mn": 1_000_000,
            "m": 1_000_000,
            "": 1,
        }[suffix.lower()]
        values.add(float(amount) * multiplier)
    return values


def _headline_money_mentions(story: dict) -> List[Tuple[float, Set[str], float]]:
    """Return headline amounts, nearby metric words, and implied precision."""
    title = story.get("title", "") or ""
    ignored = {"a", "an", "and", "at", "for", "from", "in", "of", "on", "over", "plus", "the", "to", "with"}
    mentions = []
    matches = list(_MONEY_RE.finditer(title))
    for index, match in enumerate(matches):
        amount = float(match.group(1))
        suffix = (match.group(2) or "").lower()
        multiplier = {
            "trillion": 1_000_000_000_000,
            "tn": 1_000_000_000_000,
            "t": 1_000_000_000_000,
            "billion": 1_000_000_000,
            "bn": 1_000_000_000,
            "b": 1_000_000_000,
            "million": 1_000_000,
            "mn": 1_000_000,
            "m": 1_000_000,
            "": 1,
        }[suffix]
        # Stop at the next amount so its metric words are not attributed to this
        # one: in "$9.4bn valuation on $500m raise", "raise" describes $500m only.
        window_end = matches[index + 1].start() if index + 1 < len(matches) else len(title)
        following_words = re.findall(r"[a-z0-9]+", title[match.end():window_end].lower())[:5]
        context = {word for word in following_words if word not in ignored}
        decimal_places = len(match.group(1).partition(".")[2])
        resolution = multiplier * (10 ** -decimal_places)
        mentions.append((amount * multiplier, context, resolution))
    return mentions


def _named_regulators(story: dict) -> Set[str]:
    text = _story_text(story).lower()
    return {
        name
        for name, patterns in _REGULATOR_ALIASES.items()
        if any(re.search(pattern, text) for pattern in patterns)
    }


def _material_conflicts(candidates: list) -> List[str]:
    """Find deterministic conflicts that are unsafe to break by feed order."""
    conflicts = []
    mention_sets = [_headline_money_mentions(candidate) for candidate in candidates]
    conflicting_amounts = set()
    for index, left_mentions in enumerate(mention_sets):
        for right_mentions in mention_sets[index + 1:]:
            for left_amount, left_context, left_resolution in left_mentions:
                for right_amount, right_context, right_resolution in right_mentions:
                    # Different headline metrics can legitimately describe the same event
                    # (for example, transfer volume versus quarterly revenue). Only block
                    # when the nearby metric words show that the amounts describe the same
                    # thing, such as two reports of the size of one fine or breach.
                    if not left_context.intersection(right_context):
                        continue
                    larger = max(left_amount, right_amount)
                    smaller = max(min(left_amount, right_amount), 1)
                    difference = larger - smaller
                    # Headlines routinely round the same figure at different precision
                    # (for example, $1.10bn versus $1.17bn). Allow at most three
                    # quarters of the coarser source's implied unit, bounded to a
                    # narrow 7.5% relative tolerance. Material discrepancies still
                    # block publication.
                    rounding_tolerance = min(
                        max(left_resolution, right_resolution) * 0.75,
                        smaller * 0.075,
                    )
                    tolerance = max(smaller * 0.05, rounding_tolerance)
                    if difference > tolerance:
                        conflicting_amounts.update((left_amount, right_amount))
    if conflicting_amounts:
        conflicts.append(
            "Conflicting headline amounts: "
            + ", ".join(f"${amount:,.0f}" for amount in sorted(conflicting_amounts))
        )

    regulator_sets = [_named_regulators(candidate) for candidate in candidates]
    non_empty_regulators = [regulators for regulators in regulator_sets if regulators]
    if len(non_empty_regulators) > 1 and any(
        regulators != non_empty_regulators[0] for regulators in non_empty_regulators[1:]
    ):
        rendered = sorted({"/".join(sorted(regulators)) for regulators in non_empty_regulators})
        conflicts.append("Conflicting regulator attribution: " + " vs ".join(rendered))

    return conflicts


def consolidate_story_sources(stories: list, ranking: Optional[dict] = None) -> Tuple[list, list]:
    """
    Cluster same-event candidates and retain the most authoritative source.

    Stories may either arrive as separate duplicate candidates or include a
    ``source_candidates`` list emitted by the researcher/parser contract.
    Returns ``(canonical_stories, decisions)``. The result is independent of
    candidate/feed order.
    """
    if not stories:
        return [], []

    expanded = []
    for story_index, story in enumerate(stories):
        source_group = f"story:{story_index}"
        attached_sources = [
            source
            for source in story.get("source_candidates", []) or []
            if isinstance(source, dict) and source.get("url")
        ]
        if attached_sources:
            # The parent title/body are parser synthesis, not independent source
            # evidence. When explicit source records exist, compare only their
            # reported facts; otherwise a rounded summary headline can create a
            # false same-tier conflict with its own underlying source.
            for source in attached_sources:
                candidate = _candidate_from_source(story, source)
                candidate["_source_group"] = source_group
                expanded.append(candidate)
        else:
            parent = dict(story)
            parent["_source_group"] = source_group
            expanded.append(parent)

    clusters: List[List[dict]] = []
    for story in expanded:
        matching_indexes = [
            index for index, cluster in enumerate(clusters)
            if any(_same_event(story, existing) for existing in cluster)
        ]
        if not matching_indexes:
            clusters.append([story])
            continue

        first = matching_indexes[0]
        clusters[first].append(story)
        for index in reversed(matching_indexes[1:]):
            clusters[first].extend(clusters.pop(index))

    canonical = []
    decisions = []
    for cluster in clusters:
        unique_by_url = {}
        for candidate in cluster:
            normalized_url = _normalize_url(_story_source_url(candidate))
            key = normalized_url or f"missing:{candidate.get('source_name', '')}:{candidate.get('title', '')}"
            current = unique_by_url.get(key)
            if current is None or _source_sort_key(candidate, ranking) < _source_sort_key(current, ranking):
                unique_by_url[key] = candidate

        candidates = sorted(unique_by_url.values(), key=lambda item: _source_sort_key(item, ranking))
        winner = dict(candidates[0])
        winner.pop("_source_group", None)
        winner["source_candidates"] = [
            _source_audit_record(candidate, ranking)
            for candidate in candidates
            if _story_source_url(candidate)
        ]
        canonical.append(winner)

        if len(candidates) > 1:
            winning_tier = source_authority_tier(winner, ranking)
            peer_candidates = [
                candidate for candidate in candidates
                if source_authority_tier(candidate, ranking) == winning_tier
            ]
            decisions.append({
                "title": winner.get("title", "Untitled"),
                "selected": {
                    "name": winner.get("source_name", ""),
                    "url": _story_source_url(winner),
                    "tier": source_authority_tier(winner, ranking),
                },
                "rejected": [
                    {
                        "name": candidate.get("source_name", ""),
                        "url": _story_source_url(candidate),
                        "tier": source_authority_tier(candidate, ranking),
                    }
                    for candidate in candidates[1:]
                ],
                "blocking_conflicts": _material_conflicts(peer_candidates),
                "resolved_lower_tier_conflicts": _material_conflicts(candidates)
                if len(peer_candidates) < len(candidates) else [],
            })

    return canonical, decisions


def source_conflict_errors(decisions: list) -> List[str]:
    """Describe unresolved same-tier source conflicts on clustered stories.

    A conflict drops that story cluster. It blocks the release only when the
    stories that remain fall below the minimum usable count.
    """
    errors = []
    for decision in decisions or []:
        for conflict in decision.get("blocking_conflicts", []) or []:
            errors.append(f"{decision.get('title', 'Untitled')}: {conflict}")
    return errors


class InsufficientStoryCandidates(RuntimeError):
    """Raised when fewer than the minimum usable stories remain."""

    def __init__(self, available: int, summary: Optional[dict] = None):
        self.available = available
        self.summary = dict(summary or {})
        self.summary["usable_count"] = available
        lines = [
            "Release blocked: fewer than five fresh canonical story candidates "
            f"remain after deterministic filtering ({available} available)"
        ]
        dropped = self.summary.get("dropped_stories") or []
        if dropped:
            lines.append("Dropped for unresolved same-tier source conflicts:")
            lines.extend(
                f"- {item.get('title', 'Untitled')}: {item.get('reason', '')}"
                for item in dropped
            )
        super().__init__("\n".join(lines))


def _source_decision_key(decision: dict) -> str:
    selected = decision.get("selected") or {}
    url = _normalize_url(selected.get("url", ""))
    if url:
        return f"url:{url}"
    title = (decision.get("title") or "Untitled").strip().lower()
    return f"title:{title}"


def _story_decision_key(story: dict) -> str:
    url = _normalize_url(_story_source_url(story))
    if url:
        return f"url:{url}"
    title = (story.get("title") or "Untitled").strip().lower()
    return f"title:{title}"


def exclude_blocking_source_conflicts(
    stories: list,
    decisions: list,
) -> Tuple[list, list]:
    """Drop canonical stories whose same-tier sources materially conflict.

    Returns ``(kept_stories, dropped)``. Each dropped record has ``title``,
    ``reason``, and ``url``. Lower-tier disagreements stay in ``kept_stories``.
    """
    reasons_by_key = {}
    for decision in decisions or []:
        conflicts = [
            conflict
            for conflict in (decision.get("blocking_conflicts") or [])
            if conflict
        ]
        if not conflicts:
            continue
        selected = decision.get("selected") or {}
        reasons_by_key[_source_decision_key(decision)] = {
            "title": decision.get("title") or "Untitled",
            "reason": "; ".join(conflicts),
            "url": selected.get("url", ""),
        }

    kept = []
    dropped = []
    for story in stories or []:
        record = reasons_by_key.get(_story_decision_key(story))
        if record is None:
            kept.append(story)
            continue
        dropped.append({
            "title": story.get("title") or record["title"],
            "reason": record["reason"],
            "url": _story_source_url(story) or record["url"],
        })
    return kept, dropped


def apply_source_conflict_policy(
    stories: list,
    decisions: list,
    minimum_stories: int = 5,
) -> Tuple[list, dict]:
    """Drop conflicting story clusters and keep a releasable candidate pool.

    Returns ``(kept_stories, summary)``. ``summary["dropped_stories"]`` lists
    each dropped title and the conflict reason. Raises
    ``InsufficientStoryCandidates`` when fewer than ``minimum_stories`` remain.
    That is the same floor the pipeline applies again after freshness and
    deduplication filtering, so one unresolved conflict cannot publish an
    edition that no longer has five usable stories.
    """
    kept, dropped = exclude_blocking_source_conflicts(stories, decisions)
    summary = {
        "dropped_stories": [
            {"title": item["title"], "reason": item["reason"]}
            for item in dropped
        ],
        "usable_count": len(kept),
    }
    if len(kept) < minimum_stories:
        raise InsufficientStoryCandidates(len(kept), summary)
    return kept, summary


def format_run_summary(summary: Optional[dict], blocked: bool = False) -> str:
    """Render dropped stories and the usable-candidate count for the run log."""
    summary = summary or {}
    dropped = list(summary.get("dropped_stories") or [])
    lines = ["--- Run summary ---"]
    if dropped:
        noun = "story" if len(dropped) == 1 else "stories"
        lines.append(
            f"Dropped {len(dropped)} {noun} for unresolved same-tier source conflicts:"
        )
        for item in dropped:
            lines.append(f"- {item.get('title', 'Untitled')}: {item.get('reason', '')}")
    else:
        lines.append("Dropped stories: none")
    if summary.get("usable_count") is not None:
        lines.append(f"Usable story candidates: {summary.get('usable_count')}")
    if blocked:
        lines.append("Release blocked: fewer than five usable story candidates remain")
    return "\n".join(lines)


def validate_canonical_sources(news_items: list, canonical_stories: list) -> List[str]:
    """Return release-blocking errors when the writer substitutes a non-canonical source."""
    canonical_urls = {
        _normalize_url(_story_source_url(story))
        for story in canonical_stories
        if _story_source_url(story)
    }
    errors = []
    for item in news_items or []:
        normalized_url = _normalize_url(_story_source_url(item))
        if not normalized_url:
            errors.append(f"Missing source URL for '{item.get('title', 'Untitled')}'")
        elif normalized_url not in canonical_urls:
            errors.append(
                f"Non-canonical source for '{item.get('title', 'Untitled')}': {normalized_url}"
            )
    return errors


def freshness_output_errors(
    news_items: list,
    canonical_stories: list,
    edition_date,
    max_age_hours: int = 96,
    max_source_lag_hours: int = 24,
) -> List[str]:
    """Block stale hooks and old background promoted as a current source."""
    edition = _parse_story_date(edition_date)
    if edition is None:
        return [f"Unparseable edition date: {edition_date}"]

    canonical_by_url = {
        _normalize_url(_story_source_url(story)): story
        for story in canonical_stories or []
        if _story_source_url(story)
    }
    errors = []
    for item in news_items or []:
        title = item.get("title", "Untitled")
        source_url = _normalize_url(_story_source_url(item))
        candidate = canonical_by_url.get(source_url)
        if candidate is None:
            continue

        event_date = _parse_story_date(candidate.get("event_date"))
        source_date = _parse_story_date(
            candidate.get("source_published_at", candidate.get("publication_date"))
        )
        if event_date is None:
            errors.append(f"Missing or invalid event date for '{title}'")
            continue
        if source_date is None:
            errors.append(f"Missing or invalid canonical source date for '{title}'")
            continue

        age_hours = (edition - event_date).total_seconds() / 3600
        source_lag_hours = (event_date - source_date).total_seconds() / 3600
        if age_hours > max_age_hours:
            errors.append(
                f"Stale event for '{title}': {event_date.date()} is "
                f"{age_hours:.0f}h before the edition"
            )
        if source_lag_hours > max_source_lag_hours:
            errors.append(
                f"Canonical source predates the news hook for '{title}': "
                f"source {source_date.date()}, event {event_date.date()}"
            )
        if age_hours < -24 or source_date - edition > timedelta(hours=24):
            errors.append(f"Future-dated event or source for '{title}'")
    return errors


def filter_fresh_story_candidates(
    stories: list,
    edition_date,
    max_age_hours: int = 96,
    max_source_lag_hours: int = 24,
) -> Tuple[list, list]:
    """Remove candidates that the final freshness gate would reject."""
    fresh = []
    rejected = []
    for story in stories or []:
        errors = freshness_output_errors(
            [story],
            [story],
            edition_date,
            max_age_hours=max_age_hours,
            max_source_lag_hours=max_source_lag_hours,
        )
        if errors:
            rejected.append({"story": story, "errors": errors})
        else:
            fresh.append(story)
    return fresh, rejected


def _story_text(story: dict) -> str:
    """Build canonical text used by deduplication from story title and body/summary."""
    return f"{story.get('title', '')} {story.get('body', story.get('summary', ''))}".strip()


def _story_source_url(story: dict) -> str:
    """Extract source URL from story from either top-level or nested source object."""
    source_url = story.get('source_url', '')
    if source_url:
        return source_url
    source = story.get('source', {})
    return source.get('url', '') if isinstance(source, dict) else ''


def rank_stories_for_selection(stories: list) -> list:
    """Normalize the research score used as the Writer's starting signal."""
    ranked = []
    for story in stories or []:
        candidate = dict(story)
        final_score = float(candidate.get("final_score", 0) or 0)
        candidate["selection_score"] = final_score
        ranked.append(candidate)

    return sorted(
        ranked,
        key=lambda story: (
            float(story.get("selection_score", 0) or 0),
            float(story.get("final_score", 0) or 0),
        ),
        reverse=True,
    )


def required_selection_errors(news_items: list, candidate_stories: list) -> List[str]:
    """Return an error when the final brief omits the top verified candidate."""
    candidates = candidate_stories or []
    published_urls = {
        _normalize_url(_story_source_url(story))
        for story in news_items or []
        if _story_source_url(story)
    }
    errors = []
    top_story = candidates[0] if candidates else None
    top_url = _normalize_url(_story_source_url(top_story)) if top_story else ""
    if top_url and top_url not in published_urls:
        errors.append(
            f"Top-ranked candidate omitted: {top_story.get('title', 'Untitled')} ({top_url})"
        )

    return errors


def revision_output_errors(
    news_items: list,
    canonical_stories: list,
    candidate_stories: list,
    edition_date,
    max_age_hours: int = 96,
    max_source_lag_hours: int = 24,
) -> List[str]:
    """Return every release-blocking error introduced by an editor revision."""
    return [
        *unverified_output_errors(news_items),
        *validate_canonical_sources(news_items, canonical_stories),
        *freshness_output_errors(
            news_items,
            canonical_stories,
            edition_date,
            max_age_hours=max_age_hours,
            max_source_lag_hours=max_source_lag_hours,
        ),
        *required_selection_errors(news_items, candidate_stories),
    ]


# A rewritten headline about the same deal should not come back as a fresh
# story or a What's Hot item during the following week.
EVENT_DEDUPE_LOOKBACK_DAYS = 7

_AMOUNT_RE = re.compile(
    r"(?:[$£€]\s?\d+(?:\.\d+)?(?:\s?(?:billion|million|bn|m|b)\b)?)"
    r"|(?:\b\d+(?:\.\d+)?\s?(?:billion|million|bn)\b)",
    re.IGNORECASE,
)
_AMOUNT_PARTS_RE = re.compile(
    r"(\d+(?:\.\d+)?)\s*(billion|million|bn|m|b)?",
    re.IGNORECASE,
)
_SALIENT_TOKEN_RE = re.compile(r"\b[a-z0-9]+\b")
_SALIENT_STOPWORDS = {
    "about", "after", "again", "against", "also", "amid", "bank", "banks",
    "company", "could", "deal", "from", "have", "into", "market", "more",
    "news", "over", "payment", "payments", "says", "said", "than", "that",
    "their", "this", "through", "under", "with", "will", "would", "year",
    "years", "week", "today", "report", "reports", "reported", "according",
    "sources", "source", "million", "billion", "series", "round", "growth",
    "checkout", "customers", "customer", "financial", "fintech", "service",
    "services", "platform", "global", "first", "major", "plans", "planned",
    "announced", "announces", "announcement", "new",
}
_EVENT_WORD_STOP = {
    "acquire", "acquired", "acquires", "acquiring", "acquisition",
    "announce", "buy", "buying", "buys", "bought", "purchase", "purchased",
    "launch", "launched", "launches", "launching", "introduce", "introduced",
    "unveil", "unveiled", "unveils", "debut", "debuts",
    "raise", "raised", "raises", "raising", "funding", "invest", "invests",
    "invested", "investment", "secure", "secured", "secures", "securing",
    "merge", "merged", "merger", "merges", "partner", "partnership",
    "expand", "expansion", "regulate", "regulation", "regulatory",
}
_WHATS_HOT_EVENT_TYPES = {
    "fundraising": "funding",
    "funding": "funding",
    "m&a": "acquisition",
    "acquisition": "acquisition",
    "merger": "merger",
    "product": "launch",
    "launch": "launch",
    "expansion": "expansion",
}
_DEAL_EVENTS = {"acquisition", "merger", "ipo", "funding"}


def _canonical_amount(raw: str) -> str:
    """Collapse '$500 million' and '$500m' onto one comparable value."""
    match = _AMOUNT_PARTS_RE.search(raw or "")
    if not match:
        return ""
    try:
        number = Decimal(match.group(1))
    except InvalidOperation:
        return ""
    scale = (match.group(2) or "").lower()
    if scale in {"billion", "bn", "b"}:
        number *= Decimal("1000000000")
    elif scale in {"million", "m"}:
        number *= Decimal("1000000")
    else:
        return ""
    if number < Decimal("1000000"):
        return ""
    return str(int(number))


def _extract_amounts(text: str) -> Set[str]:
    amounts = set()
    for match in _AMOUNT_RE.finditer(text or ""):
        canonical = _canonical_amount(match.group(0))
        if canonical:
            amounts.add(canonical)
    return amounts


def _item_event_text(item) -> str:
    """Build the text used to decide whether two items are the same event."""
    if not isinstance(item, dict):
        return str(item or "")
    parts = [
        item.get("company", ""),
        item.get("type", ""),
        item.get("title", ""),
        item.get("description", ""),
        item.get("body", ""),
        item.get("summary", ""),
    ]
    return " ".join(str(part) for part in parts if part).strip()


def _salient_tokens(text: str, companies: Set[str]) -> Set[str]:
    company_tokens = set()
    for company in companies:
        company_tokens.update(_SALIENT_TOKEN_RE.findall(company.lower()))
    tokens = set()
    for token in _SALIENT_TOKEN_RE.findall((text or "").lower()):
        if len(token) < 4:
            continue
        if token in _SALIENT_STOPWORDS or token in _EVENT_WORD_STOP or token in company_tokens:
            continue
        tokens.add(token)
    return tokens


def _event_view(item) -> Dict[str, Set[str]]:
    record = item if isinstance(item, dict) else {"title": str(item or "")}
    text = _item_event_text(record)
    entities = _extract_entities(text)
    companies = set(entities.get("companies", set()))
    explicit_company = str(record.get("company", "") or "").strip().lower()
    if explicit_company:
        companies.add(explicit_company)
    events = set(entities.get("events", set()))
    mapped = _WHATS_HOT_EVENT_TYPES.get(str(record.get("type", "") or "").strip().lower())
    if mapped:
        events.add(mapped)
    return {
        "companies": companies,
        "events": events,
        "amounts": _extract_amounts(text),
        "salient": _salient_tokens(text, companies),
    }


def same_underlying_event(left, right) -> Tuple[bool, str]:
    """Return whether two items are the same event, not merely the same URL or title.

    A match needs the same company and the same kind of event, plus a shared
    amount, a multi-party deal, or distinctive shared terms. A later round with
    a different amount, or a different action by the same company, is kept.
    """
    left_view = _event_view(left)
    right_view = _event_view(right)
    common_companies = left_view["companies"] & right_view["companies"]
    common_events = left_view["events"] & right_view["events"]
    if not common_companies or not common_events:
        return False, ""

    common_amounts = left_view["amounts"] & right_view["amounts"]
    if left_view["amounts"] and right_view["amounts"] and not common_amounts:
        return False, ""

    companies = ", ".join(sorted(common_companies))
    events = ", ".join(sorted(common_events))
    if common_amounts:
        amounts = ", ".join(sorted(common_amounts))
        return True, f"Same underlying event: {companies} / {events} / amount {amounts}"

    if len(common_companies) >= 2 and (common_events & _DEAL_EVENTS):
        return True, f"Same underlying event: {companies} / {events}"

    shared = left_view["salient"] & right_view["salient"]
    distinctive = {
        token for token in shared
        if len(token) >= 5 or any(character.isdigit() for character in token)
    }
    has_digit = any(any(character.isdigit() for character in token) for token in distinctive)
    if len(distinctive) >= 2 or (len(distinctive) >= 1 and has_digit):
        terms = ", ".join(sorted(distinctive))
        return True, f"Same underlying event: {companies} / {events} / terms {terms}"

    return False, ""


def within_event_lookback(
    item,
    max_age_days: Optional[int] = EVENT_DEDUPE_LOOKBACK_DAYS,
    today: Optional[date] = None,
) -> bool:
    """Keep undated items. Drop items older than the event-dedupe window."""
    if max_age_days is None or not isinstance(item, dict):
        return True
    raw = str(item.get("date") or item.get("publication_date") or "")[:10]
    if not raw:
        return True
    try:
        published = datetime.strptime(raw, "%Y-%m-%d").date()
    except ValueError:
        return True
    age = ((today or date.today()) - published).days
    if age < 0:
        return True
    return age <= max_age_days


def _history_in_window(items: list, max_age_days: Optional[int], today: Optional[date]) -> list:
    return [
        item for item in (items or [])
        if within_event_lookback(item, max_age_days=max_age_days, today=today)
    ]


def filter_whats_hot_against_history(
    whats_hot_items: list,
    historical_items: list,
    max_age_days: Optional[int] = EVENT_DEDUPE_LOOKBACK_DAYS,
    today: Optional[date] = None,
) -> Tuple[list, list]:
    """Drop What's Hot items that repeat an event from the lookback window.

    The comparison set is recent main stories and recent What's Hot items.
    A different URL or a rewritten description still counts as the same event.
    """
    if not whats_hot_items:
        return [], []

    history = _history_in_window(historical_items, max_age_days, today)
    if not history:
        return list(whats_hot_items), []

    historical_urls = set()
    for item in history:
        normalized = _normalize_url(_story_source_url(item))
        if normalized:
            historical_urls.add(normalized)

    filtered = []
    removed = []
    for item in whats_hot_items:
        normalized = _normalize_url(_story_source_url(item))
        if normalized and normalized in historical_urls:
            removed.append({
                "item": item,
                "reason": f"Same source URL as a recent item ({normalized})",
            })
            continue

        reason = ""
        for historical in history:
            is_same, event_reason = same_underlying_event(item, historical)
            if is_same:
                reason = event_reason
                break
        if reason:
            removed.append({"item": item, "reason": reason})
        else:
            filtered.append(item)
    return filtered, removed


def _build_historical_index(historical_stories: list) -> Tuple[list, list, Set[str], Dict[str, str]]:
    """Pre-compute reusable historical structures for deduplication checks."""
    historical_texts = []
    historical_titles = []
    historical_urls = set()
    historical_url_to_title = {}

    for story in historical_stories:
        historical_texts.append(_story_text(story))
        historical_titles.append(story.get('title', ''))

        norm_url = _normalize_url(_story_source_url(story))
        if norm_url:
            historical_urls.add(norm_url)
            historical_url_to_title[norm_url] = story.get('title', 'Unknown')

    return historical_texts, historical_titles, historical_urls, historical_url_to_title


def _title_similarity(title1: str, title2: str) -> float:
    """
    Calculate similarity between two titles using word overlap.
    Titles are short, so word overlap is more reliable than on full-body text.
    """
    words1 = _tokenize_words(title1)
    words2 = _tokenize_words(title2)
    # Remove very short filler words for better signal
    stopwords = {"a", "an", "the", "to", "in", "of", "and", "for", "is", "on", "at", "by", "or", "its"}
    words1 = words1 - stopwords
    words2 = words2 - stopwords
    if not words1 or not words2:
        return 0.0
    intersection = words1.intersection(words2)
    union = words1.union(words2)
    return len(intersection) / len(union) if union else 0.0


def filter_against_history(
    new_stories: list,
    historical_stories: list,
    similarity_threshold: float = 0.6,
    use_hybrid: bool = True,
    use_embeddings: bool = True,
    verbose: bool = False,
    max_age_days: Optional[int] = EVENT_DEDUPE_LOOKBACK_DAYS,
    today: Optional[date] = None,
) -> Tuple[list, list]:
    """
    Filter out stories that repeat coverage from the event-dedupe window.

    Detection layers (checked in order):
    1. URL match - same source article URL = instant duplicate
    2. Title similarity - high title overlap (>50%) = duplicate
    3. Event signature - same company and event, with a shared amount, a
       multi-party deal, or distinctive shared terms. This catches the same
       story rewritten under a different headline and URL.
    4. Hybrid detection - entity extraction + word similarity + embeddings

    Historical items dated outside ``max_age_days`` are ignored. Undated items
    stay in the comparison set so callers that already applied a window, and
    existing fixtures, keep their current behaviour.

    Args:
        new_stories: List of story dicts to filter (today's stories)
        historical_stories: List of story dicts to compare against (recent coverage)
        similarity_threshold: Jaccard similarity threshold (0-1) for word-only mode.
            Default 0.6. Ignored when use_hybrid=True.
        use_hybrid: Use hybrid detection (entities + words + embeddings). Default True.
        use_embeddings: Include embedding similarity in hybrid mode. Default True.
        verbose: Print detailed matching info for debugging. Default False.
        max_age_days: Ignore history older than this many days. Default 7.
        today: Date the window is measured from. Defaults to the local date.

    Returns:
        Tuple of (filtered_stories, removed_stories_with_reasons)
        - filtered_stories: Stories that are NOT duplicates
        - removed_stories: List of dicts with 'story' and 'reason' for each removed story
    """
    if not new_stories:
        return [], []

    historical_stories = _history_in_window(historical_stories, max_age_days, today)
    if not historical_stories:
        return new_stories, []

    historical_texts, historical_titles, historical_urls, historical_url_to_title = _build_historical_index(historical_stories)

    filtered = []
    removed = []

    for story in new_stories:
        story_text = _story_text(story)
        story_title = story.get('title', 'Untitled')

        is_duplicate = False
        duplicate_reason = ""

        # Layer 1: URL-based deduplication (most reliable)
        norm_story_url = _normalize_url(_story_source_url(story))

        if norm_story_url and norm_story_url in historical_urls:
            is_duplicate = True
            matched_title = historical_url_to_title.get(norm_story_url, 'Unknown')
            duplicate_reason = f"Same source URL as '{matched_title[:50]}...' ({norm_story_url})"
            if verbose:
                print(f"  🔴 DUPLICATE (URL): {story_title[:40]}...")
                print(f"     Matched URL: {norm_story_url}")

        # Layer 2: Title similarity (catches same story from different sources or rewrites)
        if not is_duplicate:
            for hist_title in historical_titles:
                title_sim = _title_similarity(story_title, hist_title)
                if title_sim > 0.5:
                    is_duplicate = True
                    duplicate_reason = f"Title similarity {title_sim:.0%} with '{hist_title[:50]}...'"
                    if verbose:
                        print(f"  🔴 DUPLICATE (TITLE): {story_title[:40]}...")
                        print(f"     Matched: {hist_title[:40]}...")
                        print(f"     Title similarity: {title_sim:.0%}")
                    break

        # Layer 3: same underlying event, even when the URL and title differ
        if not is_duplicate:
            for historical in historical_stories:
                is_same, event_reason = same_underlying_event(story, historical)
                if is_same:
                    is_duplicate = True
                    duplicate_reason = event_reason
                    if verbose:
                        print(f"  🔴 DUPLICATE (EVENT): {story_title[:40]}...")
                        print(f"     {event_reason}")
                    break

        # Layer 4: Hybrid detection (entity + word + embedding similarity)
        if not is_duplicate:
            for i, historical_text in enumerate(historical_texts):
                if use_hybrid:
                    is_dup, debug_info = is_duplicate_hybrid(
                        story_text,
                        historical_text,
                        word_threshold=0.3,
                        embedding_threshold=0.8,
                        use_embeddings=use_embeddings
                    )
                    if is_dup:
                        is_duplicate = True
                        historical_title = historical_stories[i].get('title', 'Unknown')
                        duplicate_reason = f"Matched '{historical_title[:50]}...' - {debug_info['decision_reason']}"
                        if verbose:
                            print(f"  🔴 DUPLICATE: {story_title[:40]}...")
                            print(f"     Matched: {historical_title[:40]}...")
                            print(f"     Reason: {debug_info['decision_reason']}")
                            print(f"     Entities: {debug_info['entities1']} vs {debug_info['entities2']}")
                        break
                else:
                    similarity = _calculate_similarity(story_text, historical_text)
                    if similarity > similarity_threshold:
                        is_duplicate = True
                        historical_title = historical_stories[i].get('title', 'Unknown')
                        duplicate_reason = f"Word similarity {similarity:.1%} with '{historical_title[:50]}...'"
                        break

        if is_duplicate:
            removed.append({"story": story, "reason": duplicate_reason})
        else:
            filtered.append(story)
            if verbose:
                print(f"  🟢 KEPT: {story_title[:50]}...")

    return filtered, removed
