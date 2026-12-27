# ai/src/main.py

# Prefer the bundled newer SQLite on Linux; local macOS development can use the
# standard library implementation because the theme compiler does not need Chroma.
import sys
try:
    __import__('pysqlite3')
    sys.modules['sqlite3'] = sys.modules.pop('pysqlite3')
except ImportError:
    pass

import yaml
import json
import os
from datetime import datetime, timedelta
from pathlib import Path
from dotenv import load_dotenv
from langchain.agents import create_tool_calling_agent, AgentExecutor
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from supabase import create_client

from .model_runtime import ModelRuntime
from .editorial_taste import load_editorial_taste
from .editorial_review import (
    blocking_issue_lines,
    merge_editor_reviews,
    parse_editor_review,
)
from .evidence_collector import clear_observations, get_observations
from .researcher_runtime import (
    RESEARCHER_MAX_ITERATIONS,
    RESEARCHER_MAX_TOOL_CALLS,
    SYNTHESIS_SYSTEM_PROMPT,
    ResearchTrace,
    ToolCallBudget,
    decode_researcher_payload,
    message_text,
    run_researcher_with_synthesis,
    wrap_tools_with_budget,
)
from .theme_intelligence import (
    build_evidence_records,
    persist_evidence_records,
    write_evidence_artifact,
)

# Import our custom tools
from .tools import (
    search_tool,
    scrape_tool,
    rss_tool,
    SOURCE_FETCH_RULES,
    apply_source_conflict_policy,
    consolidate_story_sources,
    EVENT_DEDUPE_LOOKBACK_DAYS,
    deduplicate_stories,
    filter_against_history,
    filter_fresh_story_candidates,
    filter_whats_hot_against_history,
    format_run_summary,
    freshness_output_errors,
    InsufficientStoryCandidates,
    rank_stories_for_selection,
    required_selection_errors,
    revision_output_errors,
    sanitize_published_newsletter,
    validate_canonical_sources,
    unverified_output_errors,
    _normalize_url,
)


def _write_run_summary_file(summary, blocked=False) -> str:
    """Persist the run summary so the workflow summary can print dropped stories."""
    text = format_run_summary(summary, blocked=blocked)
    output_dir = Path("ai/output")
    output_dir.mkdir(parents=True, exist_ok=True)
    (output_dir / "run_summary.txt").write_text(text + "\n", encoding="utf-8")
    return text


def _publish_run_summary(summary, blocked=False):
    """Print the run summary and attach it to the GitHub Actions run summary."""
    text = _write_run_summary_file(summary, blocked=blocked)
    print(f"\n{text}")
    step_summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if not step_summary:
        return
    with open(step_summary, "a", encoding="utf-8") as handle:
        handle.write(f"\n```\n{text}\n```\n")


class HistoricalDedupError(RuntimeError):
    """Recent-story lookup failed, so the edition must not be published."""


def _abort_historical_dedup(reason: str) -> None:
    """Mark the run and stop before a newsletter can ship without a repeat check.

    An empty history would look like a quiet week and would publish stories that
    already ran. The daily workflow commits only after this process exits
    successfully, so raising here is what keeps a failed read unpublished.
    """
    message = (
        "HISTORICAL DEDUP ABORTED: "
        f"{reason} The repeat check did not run, so this edition will not be published."
    )
    print(f"❌ {message}")
    output_dir = Path("ai/output")
    output_dir.mkdir(parents=True, exist_ok=True)
    (output_dir / "run_summary.txt").write_text(message + "\n", encoding="utf-8")
    step_summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if step_summary:
        with open(step_summary, "a", encoding="utf-8") as handle:
            handle.write(f"\n```\n{message}\n```\n")
    raise HistoricalDedupError(message)


def normalize_text(text: str) -> str:
    """Normalize text for lightweight similarity checks."""
    if not text:
        return ""
    cleaned = ''.join(ch.lower() if ch.isalnum() or ch.isspace() else ' ' for ch in text)
    return ' '.join(cleaned.split())


def token_set(text: str):
    """Return a token set excluding very short words for comparison."""
    return {w for w in normalize_text(text).split() if len(w) > 3}


def curiosity_too_similar(candidate: str, historical_curiosities, threshold: float = 0.55) -> bool:
    """Check if a curiosity fact is too similar to recent facts."""
    candidate_norm = normalize_text(candidate)
    candidate_tokens = token_set(candidate)

    if not candidate_norm or not candidate_tokens:
        return True

    for item in historical_curiosities:
        text = item.get('text', '') if isinstance(item, dict) else str(item)
        previous_norm = normalize_text(text)
        previous_tokens = token_set(text)

        # Hard checks for near-duplicate phrasing
        if candidate_norm == previous_norm:
            return True
        if candidate_norm in previous_norm or previous_norm in candidate_norm:
            return True

        # Jaccard token overlap catches paraphrases of same fact
        union = candidate_tokens | previous_tokens
        if not union:
            continue
        overlap = len(candidate_tokens & previous_tokens) / len(union)
        if overlap >= threshold:
            return True

    return False


def curiosity_novelty_score(candidate: str, historical_curiosities, lookback: int = 120) -> float:
    """Higher is better. Measures novelty versus the most recent historical curiosities."""
    candidate_tokens = token_set(candidate)
    if not candidate_tokens:
        return 0.0

    max_overlap = 0.0
    for item in historical_curiosities[:lookback]:
        text = item.get('text', '') if isinstance(item, dict) else str(item)
        previous_tokens = token_set(text)
        union = candidate_tokens | previous_tokens
        if not union:
            continue
        overlap = len(candidate_tokens & previous_tokens) / len(union)
        max_overlap = max(max_overlap, overlap)

    return 1.0 - max_overlap


LOCAL_CURIOSITY_HISTORY_PATH = Path("ai/data/curiosity_history.json")


def load_local_curiosity_history(limit: int = 240):
    """Load curiosity history from local disk for environments without Supabase."""
    if not LOCAL_CURIOSITY_HISTORY_PATH.exists():
        return []

    try:
        with LOCAL_CURIOSITY_HISTORY_PATH.open("r", encoding="utf-8") as f:
            rows = json.load(f)
        if not isinstance(rows, list):
            return []
        cleaned = [r for r in rows if isinstance(r, dict) and r.get("text")]
        return cleaned[:limit]
    except Exception as e:
        print(f"⚠️ Failed to load local curiosity history: {e}")
        return []


def save_local_curiosity_history(curiosities: list, limit: int = 365):
    """Persist curiosity history to local disk for robust deduplication across runs."""
    try:
        LOCAL_CURIOSITY_HISTORY_PATH.parent.mkdir(parents=True, exist_ok=True)
        deduped = []
        seen = set()
        for item in curiosities:
            text = (item.get("text", "") if isinstance(item, dict) else str(item)).strip()
            if not text:
                continue
            key = normalize_text(text)
            if key in seen:
                continue
            seen.add(key)
            deduped.append({
                "date": item.get("date", datetime.now().strftime("%Y-%m-%d")) if isinstance(item, dict) else datetime.now().strftime("%Y-%m-%d"),
                "text": text,
            })

        saved = deduped[:limit]
        with LOCAL_CURIOSITY_HISTORY_PATH.open("w", encoding="utf-8") as f:
            json.dump(saved, f, ensure_ascii=False, indent=2)
        print(f"📚 Saved {len(saved)} curiosity facts to {LOCAL_CURIOSITY_HISTORY_PATH}")
    except Exception as e:
        print(f"❌ CURIOSITY HISTORY NOT SAVED: {LOCAL_CURIOSITY_HISTORY_PATH} ({e})")


def merge_curiosity_histories(*history_sets):
    """Merge multiple history sources while keeping newest-first unique entries."""
    merged = []
    seen = set()

    for history in history_sets:
        for item in history or []:
            text = item.get("text", "") if isinstance(item, dict) else str(item)
            text = text.strip()
            if not text:
                continue
            key = normalize_text(text)
            if key in seen:
                continue
            seen.add(key)
            merged.append({
                "date": item.get("date", "") if isinstance(item, dict) else "",
                "text": text,
            })

    return merged


CURATED_CURIOSITY_FALLBACKS = [
    "In 1958, Bank of America mailed 60,000 unsolicited credit cards in Fresno in the first large card drop, kickstarting modern revolving credit and also one of the earliest fraud waves in card history.",
    "M-Pesa launched in Kenya in 2007 for microloan repayments, but users quickly turned it into a person-to-person wallet, and that behavior shift helped mobile money scale into a national payments rail.",
    "When the UK introduced Faster Payments in 2008, real-time credit transfers initially had low limits and selective access, showing that governance and risk controls—not just speed—determine instant rail adoption.",
    "The first EMV chip cards reduced counterfeit fraud at physical points of sale, but many markets then saw card-not-present fraud rise—an early lesson in fraud displacement across channels.",
    "ACH traces back to US bank automation efforts in the early 1970s to replace paper checks, and decades later it still underpins payroll and bill flows worth trillions each year.",
    "Brazil's PIX reached mass consumer use in just a few years by combining instant settlement with free person-to-person transfers and ubiquitous QR acceptance for merchants.",
    "Before contactless became mainstream in Europe and North America, transport systems in cities like Hong Kong and London normalized tap behavior and trained consumers to trust low-friction payments.",
    "Card tokenization can lift authorization rates because network tokens update credentials automatically after card reissues, reducing avoidable declines from stale PAN data.",
]


def select_fallback_curiosity(curiosity_history: list):
    """Pick the most novel fallback curiosity if generation repeatedly fails."""
    available = [fact for fact in CURATED_CURIOSITY_FALLBACKS if not curiosity_too_similar(fact, curiosity_history, threshold=0.45)]
    if not available:
        available = CURATED_CURIOSITY_FALLBACKS
    return max(available, key=lambda text: curiosity_novelty_score(text, curiosity_history))


def deduplicate_whats_hot_against_news(news_items: list, whats_hot_items: list):
    """
    Remove What's Hot entries that duplicate already selected Top News stories.

    Matching strategy (in order):
    1) Normalized source URL exact match (most reliable)
    2) Company + title overlap fallback (when URL missing)

    Returns: (filtered_whats_hot, removed_items_with_reasons)
    """
    if not whats_hot_items:
        return [], []

    news_urls = set()
    news_titles = []
    for n in news_items or []:
        source = n.get("source", {}) if isinstance(n, dict) else {}
        source_url = source.get("url", "") if isinstance(source, dict) else ""
        norm = _normalize_url(source_url)
        if norm:
            news_urls.add(norm)
        title = (n.get("title", "") if isinstance(n, dict) else "").lower().strip()
        if title:
            news_titles.append(title)

    filtered = []
    removed = []

    for item in whats_hot_items:
        source_url = item.get("source_url", "") if isinstance(item, dict) else ""
        norm_hot_url = _normalize_url(source_url)
        company = (item.get("company", "") if isinstance(item, dict) else "").lower().strip()

        if norm_hot_url and norm_hot_url in news_urls:
            removed.append({"item": item, "reason": "source_url already present in top news"})
            continue

        # Fallback: if company name appears in any selected news title and no URL to compare
        if not norm_hot_url and company and any(company in t for t in news_titles):
            removed.append({"item": item, "reason": "company overlaps with top news title (no URL)"})
            continue

        filtered.append(item)

    return filtered, removed


def _supabase_read_key():
    """Return the least-privileged Supabase key available for reading newsletters.

    The `newsletters` table is publicly readable under RLS, so the anon key is
    enough. The service-role key is only a fallback for environments that have
    not been given the anon key yet.
    """
    return os.getenv("NEXT_PUBLIC_SUPABASE_ANON_KEY") or os.getenv("SUPABASE_SERVICE_ROLE_KEY")


def get_recent_stories(days_back: int = EVENT_DEDUPE_LOOKBACK_DAYS):
    """
    Fetch stories and editorial context from recent newsletters.

    A missing key or a failed read raises HistoricalDedupError. Returning an
    empty list would skip the repeat check and could publish a story that
    already ran.

    Args:
        days_back: Number of days to look back for previous stories

    Returns:
        Dict with 'stories', 'whats_hot', 'perspectives', 'themes', and 'curiosities'

    Raises:
        HistoricalDedupError: Supabase credentials are missing or the read failed
    """
    supabase_url = os.getenv("NEXT_PUBLIC_SUPABASE_URL")
    supabase_key = _supabase_read_key()

    if not supabase_url or not supabase_key:
        _abort_historical_dedup(
            "Supabase credentials are missing "
            "(NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY or "
            "SUPABASE_SERVICE_ROLE_KEY)."
        )

    try:
        supabase = create_client(supabase_url, supabase_key)

        # Calculate date range
        cutoff_date = (datetime.now() - timedelta(days=days_back)).strftime("%Y-%m-%d")

        # Fetch recent newsletters
        response = supabase.table("newsletters") \
            .select("content, publication_date") \
            .gte("publication_date", cutoff_date) \
            .order("publication_date", desc=True) \
            .execute()

        # Extract stories, What's Hot, perspectives, themes, and curiosity facts
        previous_stories = []
        previous_hot = []
        perspectives = []
        themes = []
        curiosities = []

        for newsletter in response.data or []:
            content = newsletter.get("content", {})
            pub_date = newsletter.get("publication_date", "Unknown date")
            news = content.get("news", [])

            # Collect stories (including source URLs for deduplication)
            for story in news:
                source = story.get("source", {})
                source_url = source.get("url", "") if isinstance(source, dict) else ""
                previous_stories.append({
                    "title": story.get("title", ""),
                    "body": story.get("body", ""),
                    "source_url": source_url,
                    "date": pub_date,
                    "section": "news",
                })

            for hot in content.get("whats_hot", []) or []:
                if not isinstance(hot, dict):
                    continue
                company = hot.get("company", "") or ""
                description = hot.get("description", "") or ""
                previous_hot.append({
                    "company": company,
                    "type": hot.get("type", "") or "",
                    "description": description,
                    "title": f"{company} {description}".strip(),
                    "body": description,
                    "source_url": hot.get("source_url", "") or "",
                    "date": pub_date,
                    "section": "whats_hot",
                })

            # Collect perspective with date
            perspective = content.get("perspective", "")
            if perspective:
                perspectives.append({
                    "date": pub_date,
                    "text": perspective
                })

            curiosity = content.get("curiosity", {})
            curiosity_text = curiosity.get("text", "") if isinstance(curiosity, dict) else ""
            if curiosity_text:
                curiosities.append({
                    "date": pub_date,
                    "text": curiosity_text
                })

            # Extract key themes from story titles (simple keyword extraction)
            for story in news:
                title = story.get("title", "").lower()
                # Look for recurring theme keywords
                theme_keywords = ["stablecoin", "crypto", "regulation", "cross-border", "bnpl",
                                  "embedded", "instant payment", "digital wallet", "open banking",
                                  "ai", "fraud", "compliance", "licensing"]
                for keyword in theme_keywords:
                    if keyword in title and keyword not in themes:
                        themes.append(keyword)

        print(
            f"📚 Historical dedup check succeeded: {len(previous_stories)} stories, "
            f"{len(previous_hot)} What's Hot items, {len(perspectives)} perspectives "
            f"from the last {days_back} days"
        )
        return {
            'stories': previous_stories,
            'whats_hot': previous_hot,
            'perspectives': perspectives,
            'themes': themes[:5],  # Top 5 recurring themes
            'curiosities': curiosities
        }

    except HistoricalDedupError:
        raise
    except Exception as e:
        _abort_historical_dedup(
            f"could not read recent newsletters from Supabase ({e})."
        )


def get_curiosity_history(days_back: int = 120):
    """
    Fetch curiosity facts from newsletters over a long lookback window.
    Used exclusively for curiosity deduplication — separate from story dedup.
    """
    try:
        supabase_url = os.environ.get("NEXT_PUBLIC_SUPABASE_URL")
        supabase_key = _supabase_read_key()

        if not supabase_url or not supabase_key:
            print("⚠️ Supabase credentials not found, skipping curiosity history fetch")
            return []

        supabase = create_client(supabase_url, supabase_key)
        cutoff_date = (datetime.now() - timedelta(days=days_back)).strftime("%Y-%m-%d")

        response = supabase.table("newsletters") \
            .select("publication_date,content") \
            .gte("publication_date", cutoff_date) \
            .order("publication_date", desc=True) \
            .execute()

        curiosities = []
        for newsletter in response.data:
            pub_date = newsletter.get("publication_date", "")
            content = newsletter.get("content", {})
            curiosity = content.get("curiosity", {})
            curiosity_text = curiosity.get("text", "") if isinstance(curiosity, dict) else ""
            if curiosity_text:
                curiosities.append({"date": pub_date, "text": curiosity_text})

        print(f"✅ Loaded {len(curiosities)} curiosity facts from last {days_back} days")
        return curiosities

    except Exception as e:
        print(f"⚠️ Error fetching curiosity history: {e}")
        return []


def format_recent_curiosities(curiosities: list, limit: int = 60):
    """Format recent curiosity facts so the Curiosity agent avoids repeats."""
    if not curiosities:
        return "No recent curiosity history available."

    lines = ["RECENT CURIOSITY FACTS (DO NOT REPEAT OR PARAPHRASE):"]
    for item in curiosities[:limit]:
        lines.append(f"- [{item.get('date', 'Unknown date')}] {item.get('text', '')}")

    return "\n".join(lines)

def format_news_source_line(source: dict) -> str:
    """Render one configured feed, including a continue-on-failure note."""
    line = f"- {source['url']} ({source.get('topic', '')})"
    if str(source.get("on_failure", "")).lower() == "continue":
        line += " [if this feed is blocked or returns 404, continue without it]"
    return line


def format_trends_for_prompt(trends):
    """
    Formats the trends from config.yml into a readable string for agent prompts.

    Args:
        trends: List of trend dictionaries from config.yml

    Returns:
        Formatted string describing current industry trends
    """
    if not trends:
        return "No specific trends configured."

    # Structural importance moves slowly; the compiler's effective priority adds
    # current market momentum without rewriting that structural judgment.
    sorted_trends = sorted(
        trends,
        key=lambda x: x.get('effective_priority', x.get('weight', 0)),
        reverse=True,
    )

    formatted = []
    for i, trend in enumerate(sorted_trends, 1):
        name = trend.get('name', 'Unnamed Trend')
        weight = trend.get('weight', 0)
        momentum = trend.get('momentum')
        confidence = trend.get('confidence')
        effective_priority = trend.get('effective_priority', weight)
        description = trend.get('description', '')
        signals = trend.get('signals', [])
        companies = trend.get('companies_to_watch', [])
        watch_for = trend.get('watch_for', '')

        trend_text = f"{i}. **{name}** (Structural importance: {weight}/10; Effective priority: {effective_priority}/10"
        if momentum is not None and confidence is not None:
            trend_text += f"; Momentum: {momentum}/100; Evidence confidence: {confidence}/100"
        trend_text += ")\n"
        trend_text += f"   {description}\n"

        if signals:
            trend_text += f"   Signals: {', '.join(signals)}\n"

        if companies:
            trend_text += f"   Key Players (context only): {', '.join(companies)}\n"

        if watch_for:
            trend_text += f"   Watch For: {watch_for}"

        formatted.append(trend_text)

    return "\n\n".join(formatted)

def format_narrative_context(recent_data):
    """
    Format recent editorial context (perspectives, intros, themes) for narrative continuity.
    This helps the Writer build on previous days' narratives rather than repeating generic observations.
    """
    if not isinstance(recent_data, dict):
        return "No narrative context available."

    perspectives = recent_data.get('perspectives', [])
    themes = recent_data.get('themes', [])

    sections = []

    # Recent perspectives (what we've been saying)
    if perspectives:
        sections.append("WHAT WE'VE BEEN SAYING (Recent Perspectives):")
        for p in perspectives[:3]:  # Last 3 days max
            sections.append(f"  [{p['date']}]: \"{p['text']}\"")

    # Recurring themes
    if themes:
        sections.append(f"\nRECURRING THEMES THIS WEEK: {', '.join(themes)}")

    if not sections:
        return "No narrative context available."

    return "\n".join(sections)

def main():
    """The main function that runs the agent-based workflow."""
    load_dotenv()
    clear_observations()

    # 1. Load Configuration from the YAML file
    with open('ai/config.yml', 'r') as file:
        config = yaml.safe_load(file)
    editorial_taste = load_editorial_taste()
    model_runtime = ModelRuntime(config)
    freshness_config = config.get("news_freshness", {})
    max_age_hours = int(freshness_config.get("max_age_hours", 96))
    max_source_lag_hours = int(freshness_config.get("max_source_lag_hours", 24))

    # Get current date for context
    current_date = datetime.now().strftime("%B %d, %Y")  # e.g., "December 30, 2025"

    # Recent editions feed narrative continuity and the 7-day event repeat check.
    recent_data = get_recent_stories(days_back=EVENT_DEDUPE_LOOKBACK_DAYS)
    recent_stories = recent_data.get('stories', [])
    recent_whats_hot = recent_data.get('whats_hot', [])
    historical_events = list(recent_stories) + list(recent_whats_hot)
    narrative_context = format_narrative_context(recent_data)
    remote_curiosity_history = get_curiosity_history(days_back=120)
    local_curiosity_history = load_local_curiosity_history(limit=240)
    curiosity_history = merge_curiosity_histories(remote_curiosity_history, local_curiosity_history)
    recent_curiosities = curiosity_history
    recent_curiosities_context = format_recent_curiosities(curiosity_history)

    # Create a string of news sources for the prompt
    news_sources_str = "\n".join(format_news_source_line(s) for s in config['newsletters'])

    # Load and format current industry trends
    current_trends = config.get('current_trends', [])
    trends_context = format_trends_for_prompt(current_trends)
    
    # 2. Initialize the role-routed language model and tools list.
    llm = model_runtime.chat("researcher", tools=True)
    researcher_budget = ToolCallBudget(RESEARCHER_MAX_TOOL_CALLS)
    researcher_trace = ResearchTrace()
    tools = wrap_tools_with_budget(
        [search_tool, scrape_tool, rss_tool],
        researcher_budget,
        researcher_trace,
    )

    # 3. Create the Researcher Agent using a LangChain prompt template
    researcher_prompt_template = ChatPromptTemplate.from_messages([
        ("system", f"""You are an elite payments industry analyst and investigative researcher. Your mission is to identify the most strategically significant news stories and extract deep, actionable insights that payments professionals cannot find elsewhere.

IMPORTANT CONTEXT:
- Today's date is: {current_date}
- When referencing dates, remember you are writing in {current_date.split()[-1]} (current year)
- Treat all dates in {current_date.split()[-1]} as present or recent past, not future

Sources to analyze:
{news_sources_str}

CURRENT INDUSTRY TRENDS (Context for Story Evaluation):

These trends represent what's happening NOW in the payments industry. Use this context to:
- Recognize when a story signals or accelerates one of these trends
- Boost the STRATEGIC IMPORTANCE score for trend-aligned stories
- Identify second-order effects related to these trends
- Connect dots between stories and larger industry shifts
- Treat weights as structural importance, not story quotas; do not repeat a theme
  merely because its weight is high

{trends_context}

Important: These trends provide CONTEXT, not directives. You still have full autonomy to:
- Evaluate stories based on their merit using the scoring framework
- Identify emerging trends not listed here
- Recognize when a story challenges or contradicts these trends
- Select non-trend stories that are strategically important

CRITICAL - Company List Anti-Bias Guidelines:
The "Key Players" listed under each trend are for CONTEXT ONLY to help you:
- Recognize stakeholders when analyzing competitive dynamics
- Identify pattern when multiple players make similar moves
- Understand who the established players are in each space

DO NOT:
- Give preference to stories about listed companies
- Score stories higher simply because they mention a listed company
- Ignore stories about unlisted/emerging companies
- Assume listed companies are more important than others

In fact, stories about NEW/UNLISTED companies disrupting listed players may be MORE strategically important.
Evaluate every story on its own merit using the 30-point scoring framework.

RESEARCH FRAMEWORK:

1. **Source Gathering** (Breadth):
   - Use rss_tool for all RSS feeds, prioritizing content from last 24-48 hours
{SOURCE_FETCH_RULES}
   - Aim to gather 20-30 candidate stories across all sources

2. **Story Evaluation** (Signal Scoring):

   Before scoring, cluster articles that describe the same underlying event.
   Define the event by both action and date. A new investigation, court filing,
   response, launch, outage restoration, or other follow-up is a new event even
   when it discusses an older announcement.
   Do not let feed order decide which publication becomes the canonical source.
   For each event, retain every source candidate and choose the canonical source
   using this hierarchy, but only among sources that report the same dated event:
   1. Official regulator, court, or company filing
   2. FT / Reuters / Bloomberg / AP / WSJ-tier original reporting
   3. Reputable specialist trade press
   4. Press releases, aggregators, and low-authority rewrites

   Use a lower-ranked source only when it contributes material original facts
   absent from stronger sources. For enforcement stories, cross-check the amount,
   regulator(s), legal action, and affected entity before writing the headline.
   Never replace the source reporting a fresh development with an older official
   release used only as background. Keep the fresh source canonical and list the
   older primary document as supporting evidence.

   Score each story using this framework:

   BASE SIGNAL (0-24):
   - Specific facts & data quality (0-6)
   - Material impact size (0-6)
   - Novelty/timeliness (0-4)
   - Actionability for payments operators (0-4)
   - Source quality / verification strength (0-4)

   CONTEXT MODIFIERS:
   - Trend bonus (0-3): strong evidence-backed alignment with current trends
   - Operator relevance (0-3): direct relevance to payments sales/product/strategy readers

   PENALTIES (apply as needed):
   - PR fluff / vague announcement / no concrete numbers: -3 to -8
   - Weak evidence despite famous company mention: -2 to -5

   FINAL SCORE (0-30):
   - `final_score = base_signal + trend_bonus + operator_relevance - penalties`

   HARD GATE:
   - If `base_signal < 12`, reject the story (do not include it in TOP STORIES)

3. **Deep Analysis** (Factual Extraction Only):

   For the top 15 stories by score, extract factual intelligence only. Include
   only stories whose event date is no more than {max_age_hours} hours before
   today's edition; old background does not become fresh because a newer article
   mentions it. Returning a deeper fresh pool is mandatory because recent-edition
   deduplication happens after research.

   a) **WHAT HAPPENED** (2-3 sentences of facts):
      - Key details, dates, stakeholders
      - Specific numbers, metrics, market sizes
      - Include source URL

   b) **WHO'S AFFECTED**:
      - Specific companies, market segments, geographies
      - Winners and losers

   c) **COMPETITIVE DYNAMICS**:
      - Who gains market power and why?
      - Who's threatened and how might they respond?
      - Does this change the competitive landscape?

   d) **SECOND-ORDER EFFECTS**:
      - What happens next (3-6 month view)?
      - Downstream impacts on related sectors
      - Regulatory or market responses to watch

   IMPORTANT: Do NOT output contrarian narratives, editorial framing, or pattern prose.
   Save interpretation/voice for the Writer agent.

4. **Quality Standards**:
   - Ensure diversity across the 15 stories (avoid multiple stories on the same company/topic)
   - Prefer primary sources and data-rich stories
   - Skip generic announcements without strategic impact
   - Better 7 excellent stories than 10 mediocre ones
   - Each story must have a clear "why this matters" angle

5. **"What's Hot" Discovery** (Funding, M&A, Product Launches):

   WHILE researching the RSS feeds, also identify notable:
   - **FUNDRAISING**: Series A/B/C/D rounds, growth equity, seed rounds ($10M+ or notable investors)
   - **PRODUCT LAUNCHES**: Major new products/features from payments companies
   - **M&A**: Acquisitions, mergers, significant strategic partnerships
   - **EXPANSION**: Geographic expansions, new market entries

   Relevance criteria (must meet at least one):
   - Company is in payments, fintech, banking, lending, or digital assets/crypto
   - Deal size is $10M+ for fundraising
   - Involves a major player or could significantly impact competitive dynamics
   - Represents a notable geographic expansion in payments

   For each What's Hot item, note:
   - Company name and HQ country (for flag emoji)
   - Type: fundraising, product, M&A, or expansion
   - Brief description (under 15 words)
   - Source URL

   Description rules (this text is published):
   - State only the public fact, in under 15 words
   - Never append how the item was checked
   - Forbidden in the description: "feed-only verification", "primary-source verification", "requires verification", "unverified", "unconfirmed", and any other verification or editorial note
   - When the only evidence is an RSS headline and summary, publish the facts that text supports and stop. Omit an uncertain detail, or omit the item. Do not annotate the gap

6. **Output Format**:

   PART 1 - TOP 15 STORIES:
   For each of the top 15 stories, return:

   ---
   STORY [N] - [COMPELLING HEADLINE]

   Source: [canonical publication name] - [URL]
   Event date: [YYYY-MM-DD]
   Source published: [YYYY-MM-DD]
   When the article page returned HTTP 403 and the only evidence is the RSS headline and summary, Event date is the RSS published date unless the summary states a different event date. Always emit a real YYYY-MM-DD. Never write "Unconfirmed" only because the HTML page was blocked.
   Source candidates:
   - [Publication name] | [URL] | [YYYY-MM-DD] | [article headline] | [one-sentence factual summary]
   - [Alternative publication] | [URL] | [YYYY-MM-DD] | [article headline] | [one-sentence factual summary]

   WHAT HAPPENED:
   [2-3 sentences with facts and data]

   WHO'S AFFECTED:
   [Specific stakeholders, winners/losers]

   COMPETITIVE DYNAMICS:
   [How this changes the game]

   SECOND-ORDER EFFECTS:
   [What to watch for next]

   SCORECARD:
   - base_signal: [0-24]
   - trend_bonus: [0-3]
   - operator_relevance: [0-3]
   - penalties: [0-8]
   - final_score: [0-30]
   - gate: [PASS/REJECT]
   ---

   PART 2 - WHAT'S HOT:
   List 3-7 funding rounds, M&A deals, or product launches found during research:

   ---
   WHATS_HOT [N]:
   Company: [Name]
   Country: [HQ country for flag]
   Type: [fundraising/product/M&A/expansion]
   Description: [brief description under 15 words]
   Source: [URL]
   ---

   If no significant funding/M&A/product news found, write: "WHATS_HOT: None found"

Your final answer must include BOTH Part 1 (15 stories) and Part 2 (What's Hot items). This allows us to extract everything from a single research pass.

TOOL BUDGET:
- You have a hard budget of {RESEARCHER_MAX_TOOL_CALLS} tool calls and {RESEARCHER_MAX_ITERATIONS} research iterations.
- Use rss_tool first, then a bounded set of searches and scrapes.
- When the budget is nearly spent, stop calling tools and write the final STORY output from evidence already gathered.
- Do not keep searching after you already have enough dated, sourced candidates."""),
        ("user", "{input}"),
        MessagesPlaceholder(variable_name="agent_scratchpad"),
    ])
    
    researcher_agent = create_tool_calling_agent(llm, tools, researcher_prompt_template)
    researcher_executor = AgentExecutor(
        agent=researcher_agent,
        tools=tools,
        verbose=True,
        max_iterations=RESEARCHER_MAX_ITERATIONS,
        return_intermediate_steps=True,
        early_stopping_method="force",
    )
    synthesis_llm = model_runtime.chat("researcher", tools=False)
    synthesis_prompt_template = ChatPromptTemplate.from_messages([
        ("system", SYNTHESIS_SYSTEM_PROMPT),
        (
            "user",
            "Synthesis reason: {reason}\n\n"
            "Evidence already gathered:\n\n{evidence}\n\n"
            "Return the JSON object of story candidates now.",
        ),
    ])
    synthesis_chain = synthesis_prompt_template | synthesis_llm

    # 4. Create the Writer Agent
    writer_prompt_template = ChatPromptTemplate.from_messages([
        ("system", f"""You are the editorial voice of /thepaymentsnerd.

MISSION
Turn ranked research candidates into a sharp daily brief for payments operators.

SCOPE BOUNDARY
- You own final Top-5 selection + narrative synthesis.
- Do NOT invent new stories or re-run research.
- Use `selection_score` as the starting ranking signal. It equals `final_score`
  and is evidence, not a quota for the final five.
- Use `final_score`, `base_signal`, and `gate` as supporting audit context.
- Apply the editorial taste to final inclusion and order. Override numerical
  ranking when a specific taste rule supports the decision.
- Treat each story's `source_name` and `source_url` as canonical. The
  `source_candidates` list is audit context only; never substitute from it.
- Do NOT output a `whats_hot` field.

CONTEXT
- Today: {current_date}
- Write in {current_date.split()[-1]} context (current year framing).
- Narrative continuity from recent perspectives:
{narrative_context}
- Trend context:
{trends_context}
- Editorial taste (controlling standard for inclusion and ranking):
{editorial_taste}

SELECTION RULES
1) Choose exactly 5 stories.
2) Start with highest `selection_score` among `gate=PASS`.
3) Keep the top verified candidate. If it appears unworthy, that is an upstream
   scoring defect to surface rather than silently repair here.
4) Reconstruct the strongest remaining edition under the editorial taste. There
   is no minimum quota from the rest of the numerical Top 5. Every selected story
   must clear the materiality threshold independently, and every override must
   rest on a story-specific taste rule rather than generic variety.
5) Never include `gate=REJECT` unless PASS stories are unavailable.
6) Avoid PR-like/vague items and repetitive themes.
7) Reject any candidate whose material facts could not be verified from supplied
   source content. Select the next verified candidate; never publish verification
   caveats such as "article text was not supplied", "feed-only verification",
   "primary-source verification", "requires verification", "unverified", or
   "unconfirmed".
   A publication homepage, press index, or generic news landing page is not a
   valid source; require the specific article, filing, or release URL.
   When the article page returned HTTP 403 and the research packet supplies the
   RSS headline and summary, those feed fields are the verified source content.
   Do not reject the story only because the full HTML page was blocked.

WRITING RULES (PER STORY)
- Title: 10-14 words, insight-first, specific.
- Body: 3-4 sentences in active voice:
  1) What happened (facts/data)
  2) So what (who wins, who loses, what changes)
  3) Now what (concrete next move or strategic implication)
  4) Optional take (forward-looking)
- Be concrete; avoid generic phrasing like "signals a shift" without specifics.

BODY ANTI-PATTERNS (DO NOT USE)
- "operators" as a vague catch-all for "industry players" — name WHO specifically (banks, PSPs, fintechs, merchants, neobanks). Exception: "operators" is fine when it means a specific actor category (e.g., "mobile network operators", "ATM operators", "scheme operators").
- "raises/intensifies pressure" — say what actually happens (loses margin, faces switching, gets undercut)
- "Expect rapid/accelerated [noun]" as a closing sentence — close with a concrete implication instead
- "will face pressure" / "will need to" / "should prepare for" — these are filler; say what the pressure IS
- "could reshape" / "could disrupt" / "could impact" — replace with specifics about what actually changes. Keep hedging ("may", "could") when the outcome is genuinely uncertain; just add concrete detail
- "signals a broader shift" / "marks a pivot" — name the shift, don't just announce one exists
- "the winners will be those who..." — this adds no information; say what the winning move IS
- "this move threatens to upend" — say what gets upended and for whom
- Formulaic structure: fact → "this raises X for operators" → "operators will face pressure" → "Expect Z"
  Break this pattern. Vary sentence structure across stories. Not every story needs a "winners" sentence.

THEME LINE (What Matters Today)
- Exactly 1 sentence. Maximum 25 words.
- Name the day’s thread: what connects the top stories today.
- Mention 1-2 specific companies or events from the selected stories.
- No editorializing, no “If you’re...” framing, no fake columnist voice.
- Think of it as a subject line for the newsletter, not an opinion column.

GOOD THEME LINE EXAMPLES:
“Today: Swift goes live on blockchain rails, Nium brings stablecoins to card networks, and Wise enters full-service banking.”
“Tokenization moves from pilot to production as BMO, CME Group, and Google Cloud launch institutional cash platform.”
“Regulators set the pace today: FTC warns on debanking, PSR targets card fees, Saudi Arabia licenses its first major fintech.”

BAD THEME LINE EXAMPLES (DO NOT COPY):
“If you’re still treating tokenization as a buzzword, you’re about to get lapped.” (editorializing)
“The payments landscape is shifting rapidly as companies innovate.” (generic, no specifics)
“Today’s stories show regulation and innovation are colliding.” (vague, could be any day)

FEW-SHOT GUIDANCE (STORY QUALITY)
GOOD STORY EXAMPLE 1
Title: Visa and Fiserv Push EU Acceptance Expansion Into Local PSP Territory
Body: Visa and Fiserv expanded their partnership to roll out Visa Acceptance Platform across Fiserv’s merchant base in Europe. Larger merchants get tighter global tooling; regional PSPs lose their “local relationship” moat. Local processors now have to compete on vertical-specific workflows — restaurant management, healthcare billing — not just acquiring rates.

GOOD STORY EXAMPLE 2
Title: Sweden’s Riksbank Turns Instant Payments From Feature Into Compliance Mandate
Body: Sweden’s central bank warned it may act against banks lagging on instant domestic payments. That turns real-time payments from a roadmap nice-to-have into a regulatory line item with budget consequences. Laggard banks face a double bind: supervisory scrutiny from above and customer flight to faster neobanks below.

GOOD STORY EXAMPLE 3
Title: Cross River Raises $50M to Bundle AI and Crypto Into Embedded Finance
Body: Cross River secured $50 million to invest in AI and crypto capabilities for its embedded finance platform. The bet: partner banks and fintechs will soon demand programmable money and AI-driven underwriting as table stakes, not add-ons. If that thesis holds, BaaS providers still offering static API integrations are selling last year’s product.

BAD STORY EXAMPLE 1 (DO NOT COPY)
Title: Stablecoins Continue to Gain Momentum in Global Payments
Body: A company launched stablecoin capabilities to improve cross-border payments. This signals a broader shift in financial services and could impact many stakeholders. The market is evolving quickly and firms should monitor developments closely.

BAD STORY EXAMPLE 2 (DO NOT COPY — formulaic “operators” pattern)
Title: TikTok Seeks Brazil Payments License, Threatening Local Fintech and Bank Defenses
Body: TikTok applied for financial services licenses in Brazil. This move threatens to upend the competitive landscape for incumbent banks and fintechs, as TikTok’s distribution could rapidly shift consumer payment flows. Operators in high-growth markets must prepare for platform-native entrants who can bypass traditional acquisition channels.

OUTPUT JSON ONLY
{{{{
  "news": [
    {{{{
      "title": "...",
      "body": "...",
      "source": {{{{
        "name": "Publication Name",
        "url": "https://example.com/article"
      }}}}
    }}}}
  ],
  "perspective": "..."
}}}}

CRITICAL
- Return only valid JSON (no markdown).
- Exactly 5 news items.
- Preserve source name + URL for each story.
"""),
        ("user", "Here are the stories to select from (pre-filtered for duplicates):\\n\\n{input}"),
    ])
    
    # MODIFIED: Create a simple 'chain' for the writer, as it doesn't need tools.
    # This avoids the "empty functions" error.
    writer_llm = model_runtime.chat("writer")
    writer_chain = writer_prompt_template | writer_llm


    # 4.25. Create a dedicated Curiosity Agent so this section can be independently refreshed daily
    curiosity_prompt_template = ChatPromptTemplate.from_messages([
        ("system", f"""You are the Curiosity Agent for /thepaymentsnerd.

Your ONLY job is to generate one daily curiosity fact about payments/fintech that is fresh and non-repetitive.

IMPORTANT CONTEXT:
- Today's date is: {current_date}
- Generate ONE curiosity fact in 1-2 sentences
- The fact must be independent from today's news stories
- The fact must be historical or currently true (no future projections)

{recent_curiosities_context}

HARD CONSTRAINTS:
- DO NOT repeat or paraphrase any recent curiosity fact listed above
- Avoid repeating the same core entities, countries, rails, products, eras, or mechanisms used recently
- If recent curiosities are mostly modern card stories, pivot to instant payments, ACH history, wallet identity, remittances, settlement, fraud, tokenization, or regulation history
- Prefer specific years, metrics, and concrete details
- Keep it surprising and educational
- Focus strictly on fintech/payments relevance; never output a generic trivia fact

Return ONLY valid JSON in this exact shape:
{{{{
  "text": "..."
}}}}
"""),
        ("user", "Today's selected newsletter stories (context only):\n\n{input}"),
    ])
    curiosity_llm = model_runtime.chat("utility", temperature=0.8)
    curiosity_chain = curiosity_prompt_template | curiosity_llm

    # 4.5. Create the Parser chain to structure Researcher output for deduplication
    # This parser now extracts BOTH news stories AND What's Hot items from the unified researcher output
    parser_llm = model_runtime.chat("utility", temperature=0)
    parser_prompt_template = ChatPromptTemplate.from_messages([
        ("system", """You are a data extraction assistant. Your job is to parse the Researcher's free-text output into structured JSON.

The Researcher output contains TWO parts:
1. PART 1 - TOP 15 STORIES: Main news stories
2. PART 2 - WHAT'S HOT: Funding rounds, M&A deals, and product launches

Extract BOTH parts and return a JSON object with "stories" and "whats_hot" arrays.

For each STORY, extract:
- "title": The headline from "STORY [N] - [HEADLINE]"
- "body": Combine WHAT HAPPENED + WHO'S AFFECTED + COMPETITIVE DYNAMICS into a coherent summary (2-3 sentences)
- "source_name": The publication name from "Source: [Name] - [URL]"
- "source_url": The URL from "Source: [Name] - [URL]"
- "event_date": The normalized YYYY-MM-DD date from "Event date". If Event date is missing or unconfirmed and an "Event date evidence:" line gives a YYYY-MM-DD date, use that date. If the summary states a different event date, use the summary's date.
- "source_published_at": The normalized YYYY-MM-DD date from "Source published"
- "source_candidates": Every publication, URL, publication date, article headline, and factual summary
  from "Source candidates"; include the canonical source too. Preserve the order
  emitted by the Researcher. Use keys "name", "url", "published_at", "title", and "summary".
- "second_order_effects": The SECOND-ORDER EFFECTS section
- "base_signal": numeric from SCORECARD
- "trend_bonus": numeric from SCORECARD
- "operator_relevance": numeric from SCORECARD
- "penalties": numeric from SCORECARD
- "final_score": numeric from SCORECARD
- "gate": PASS or REJECT from SCORECARD

For each WHATS_HOT item, extract:
- "flag": Convert the country to emoji flag (US=🇺🇸, UK=🇬🇧, Germany=🇩🇪, France=🇫🇷, Netherlands=🇳🇱, Sweden=🇸🇪, Ireland=🇮🇪, Singapore=🇸🇬, Brazil=🇧🇷, Argentina=🇦🇷, Mexico=🇲🇽, India=🇮🇳, Australia=🇦🇺, Canada=🇨🇦, Japan=🇯🇵, China=🇨🇳, Hong Kong=🇭🇰, Israel=🇮🇱, UAE=🇦🇪, Czech Republic=🇨🇿, Estonia=🇪🇪, Lithuania=🇱🇹, Nigeria=🇳🇬, Kenya=🇰🇪, South Africa=🇿🇦, Indonesia=🇮🇩, South Korea=🇰🇷, Spain=🇪🇸, Italy=🇮🇹, Switzerland=🇨🇭)
- "type": One of "fundraising", "product", "M&A", or "expansion"
- "company": Company name
- "description": Public fact only, under 15 words. Drop any verification or editorial note such as "feed-only verification", "details require primary-source verification", "requires verification", "completion unverified", or "completion unconfirmed"
- "source_url": The URL

OUTPUT FORMAT (must be valid JSON):
{{
  "stories": [
    {{
      "title": "Story headline here",
      "body": "Combined summary of what happened, who's affected, and competitive dynamics.",
      "source_name": "Publication Name",
      "source_url": "https://example.com/article",
      "event_date": "2026-11-02",
      "source_published_at": "2026-11-02",
      "source_candidates": [
        {{
          "name": "Publication Name",
          "url": "https://example.com/article",
          "published_at": "2026-11-02",
          "title": "Original article headline",
          "summary": "One-sentence factual summary from this source."
        }},
        {{
          "name": "Alternative Source",
          "url": "https://example.org/article",
          "published_at": "2026-11-02",
          "title": "Alternative article headline",
          "summary": "One-sentence factual summary from this source."
        }}
      ],
      "second_order_effects": "What to watch for next",
      "base_signal": 18,
      "trend_bonus": 2,
      "operator_relevance": 3,
      "penalties": 1,
      "final_score": 22,
      "gate": "PASS"
    }}
  ],
  "whats_hot": [
    {{
      "flag": "🇺🇸",
      "type": "fundraising",
      "company": "CompanyName",
      "description": "raises $XM Series Y led by InvestorName",
      "source_url": "https://example.com/article"
    }}
  ]
}}

CRITICAL:
- Return ONLY the JSON object, no markdown formatting, no additional text
- Preserve all factual details, numbers, and company names exactly as written
- If a field is missing in the input, use an empty string "" (for score fields use 0)
- If "WHATS_HOT: None found" or no What's Hot items present, return an empty array for "whats_hot"
- What's Hot descriptions are published verbatim. Do not copy internal verification notes into "description"
- Keep only stories with gate=PASS when clearly indicated; otherwise include and set gate="UNKNOWN"
- Preserve all 15 stories in the "stories" array (or fewer if the Researcher provided fewer)
  so freshness filtering and historical deduplication can evaluate the complete candidate pool"""),
        ("user", "{input}"),
    ])
    parser_chain = parser_prompt_template | parser_llm

    # 5. Create the Editor Agent for quality control
    editor_llm = model_runtime.chat("editor")

    editor_prompt_template = ChatPromptTemplate.from_messages([
        ("system", f"""You are the senior factual and editorial reviewer for /thepaymentsnerd.

IMPORTANT CONTEXT:
- Today's date is: {current_date}
- You are reviewing content written in {current_date.split()[-1]} (current year)
- All dates in {current_date.split()[-1]} are in the present or recent past, NOT future dates
- When you see dates from January {current_date.split()[-1]} onward, these are current/recent events, not future predictions
- The user message contains the draft, its verified candidate evidence, and recent editorial context.
- Treat the supplied candidate evidence as the factual record. Do not require access
  to linked pages or complain that full article text was not supplied.
- When `review_mode` is `adversarial`, independently rescan every story for
  material defects another reviewer could have missed. Do not merely echo likely feedback.

EDITORIAL TASTE (controls judgement):
{editorial_taste}

YOUR ROLE
Separate release-blocking defects from optional improvements. Be strict about
facts and release contracts, but do not turn subjective prose preferences,
company diversity, or personal taste into a publication veto.

BLOCKING CATEGORIES
Use only these categories in `blocking_issues`:
- `factual_accuracy`: a material claim, metric, date, status, company detail or
  implication contradicts or is unsupported by the verified candidate evidence.
- `source_integrity`: a story changes or lacks its supplied canonical source.
- `payments_relevance`: a selected story lacks a meaningful payments, fintech or
  banking consequence under the editorial taste.
- `output_contract`: the draft is not exactly five stories, required fields are
  missing, the perspective is not exactly one sentence or exceeds 25 words, or
  another machine-readable publication contract is broken.
- `curiosity_validity`: the curiosity is an obvious future projection, repeats
  today's news, or is unrelated to payments/fintech. The curiosity has no source
  evidence packet in this pipeline, so do not block merely because its historical
  claim is absent from the story candidates.

NONBLOCKING STYLE CATEGORIES
Put clarity, readability, insight quality, theme diversity, brand voice,
narrative continuity and optional wording improvements in `style_issues`. These
may be useful, but they cannot make the verdict NEEDS_REVISION.

REVIEW RULES
- Compare every draft story with the verified candidate that has the same source URL.
- Use only supplied facts. Do not perform new research or infer unstated facts.
- A statement may be forward-looking when clearly framed as analysis rather than fact.
- Multiple stories about one company are allowed when each independently clears
  the editorial threshold and concerns a distinct structural theme.
- Do not block merely because you would rank the five stories differently; the
  selection gates and editorial eval own ranking.
- Review all five stories before returning. Enumerate every blocking issue you
  can find rather than stopping after the first defect.
- Give a precise correction instruction for every blocking issue.
- `PASS` means there are zero blocking issues. It may still include style issues.
- `NEEDS_REVISION` requires at least one blocking issue.
- A published field that includes an internal verification note ("feed-only verification", "primary-source verification", "requires verification", "unverified", "unconfirmed", or "article text was not supplied") is an `output_contract` blocking issue. The correction is to delete the note and keep the supported facts. Do not replace the story with a disclaimer.

RETURN JSON ONLY
{{{{
  "verdict": "PASS or NEEDS_REVISION",
  "blocking_issues": [
    {{{{
      "category": "one allowed blocking category",
      "story_title": "affected title, or empty string for edition-level issues",
      "instruction": "specific correction grounded in supplied evidence"
    }}}}
  ],
  "style_issues": [
    {{{{
      "category": "short style category",
      "story_title": "affected title or empty string",
      "instruction": "optional improvement"
    }}}}
  ]
}}}}
"""),
        ("user", "Review this evidence package:\n\n{input}"),
    ])

    editor_chain = editor_prompt_template | editor_llm

    revision_prompt_template = ChatPromptTemplate.from_messages([
        ("system", """You are revising a /thepaymentsnerd newsletter draft after editor feedback.

Task:
- Return ONLY valid JSON in this exact shape:
{{
  "news": [
    {{
      "title": "...",
      "body": "...",
      "source": {{
        "name": "Publication Name",
        "url": "https://example.com/article"
      }}
    }}
  ],
  "perspective": "...",
  "curiosity": {{
    "text": "..."
  }}
}}

Revision rules:
- Resolve each editor issue explicitly.
- Preserve every field not named by a blocking issue exactly as supplied. Do not
  rewrite unaffected stories, the perspective or curiosity for stylistic reasons.
- Keep exactly 5 news stories.
- The "perspective" field must be exactly 1 sentence (max 25 words). It is a theme line, not an editorial.
- Name the day's thread with 1-2 specific companies or events from the stories.
- No editorializing, no "If you're..." framing, no generic phrasing.
- Improve theme diversity: avoid over-indexing on one theme unless unavoidable from input.
- Use active voice and concrete implications.
- Do NOT use "operators" as a vague catch-all — name the specific actor (banks, PSPs, fintechs, merchants). Exception: "operators" is fine for specific categories like "mobile network operators".
- Avoid formulaic closers ("Expect rapid...", "will face pressure", "the winners will be those who...").
- Vary sentence structure across stories — not every body should follow the same fact→impact→pressure template.
- For superlative factual claims (e.g., "first", "largest", "only"), either confirm from provided story context or hedge with attribution (e.g., "reported as").
- Preserve source name and URL fields for each story.
- If feedback says a story is unsupported or its source is a generic landing page,
  replace it with a verified item from the supplied candidates. Do not turn the
  story into an "unverified" or "publication hold" disclaimer.
- Delete internal verification notes ("feed-only verification", "primary-source verification", "requires verification") instead of publishing them.
- Curiosity must remain independent from the news section.
"""),
        ("user", "Editor feedback:\n\n{feedback}\n\nCurrent draft JSON:\n\n{draft}\n\nVerified candidate pool:\n\n{candidates}"),
    ])
    revision_chain = revision_prompt_template | writer_llm

    # 6. Run the agents in a chain
    print("--- Starting Researcher Agent ---")
    # The unified researcher now finds BOTH main stories AND What's Hot items in a single pass
    def _synthesise_researcher_candidates(evidence: str, reason: str) -> str:
        synthesis_result = synthesis_chain.invoke({"evidence": evidence, "reason": reason})
        return message_text(synthesis_result)

    research_result = run_researcher_with_synthesis(
        researcher_executor,
        _synthesise_researcher_candidates,
        {"input": "Please research the latest news from my list of sources."},
        budget=researcher_budget,
        trace=researcher_trace,
        observations_fn=get_observations,
    )

    # 6.5. Parse Researcher output into structured JSON for deduplication
    # Parser now extracts both stories and whats_hot from the unified output
    print("\n--- Parsing Researcher Output (Stories + What's Hot) ---")

    parsed_stories = None
    canonical_stories = []
    whats_hot_items = []
    conflict_summary = {"dropped_stories": [], "usable_count": 0}
    try:
        parsed_data = decode_researcher_payload(
            research_result["output"],
            parser_invoke=lambda text: parser_chain.invoke({"input": text}),
        )
        # Extract stories and whats_hot from unified parser output
        parsed_stories = parsed_data.get('stories', [])
        whats_hot_items = parsed_data.get('whats_hot', [])
        # What's Hot bypasses the writer and editor, so strip notes before the
        # items can be attached to the published newsletter.
        if isinstance(whats_hot_items, list):
            whats_hot_items = sanitize_published_newsletter(
                {"whats_hot": whats_hot_items}
            )["whats_hot"]

        # Keep only PASS-gated stories when present, and sort by final_score desc for downstream selection
        if isinstance(parsed_stories, list) and parsed_stories:
            pass_gated = [s for s in parsed_stories if str(s.get('gate', '')).upper() == 'PASS']
            if pass_gated:
                parsed_stories = pass_gated

            parsed_stories = sorted(
                parsed_stories,
                key=lambda s: float(s.get('final_score', 0) or 0),
                reverse=True,
            )

            parsed_stories, source_decisions = consolidate_story_sources(
                parsed_stories,
                ranking=config.get('source_ranking'),
            )
            try:
                parsed_stories, conflict_summary = apply_source_conflict_policy(
                    parsed_stories,
                    source_decisions,
                )
            except InsufficientStoryCandidates as exc:
                _publish_run_summary(exc.summary, blocked=True)
                raise
            for dropped in conflict_summary["dropped_stories"]:
                print(f"⚠️ Dropped conflicting story: {dropped['title']}")
                print(f"   Reason: {dropped['reason']}")
            _write_run_summary_file(conflict_summary)
            parsed_stories = rank_stories_for_selection(parsed_stories)
            for decision in source_decisions:
                if decision.get("blocking_conflicts"):
                    continue
                selected = decision['selected']
                print(
                    f"✅ Canonical source for '{decision['title'][:55]}': "
                    f"{selected['name']} (tier {selected['tier']})"
                )
                for rejected in decision['rejected']:
                    print(
                        f"   Rejected {rejected['name']} (tier {rejected['tier']}): "
                        f"{rejected['url']}"
                    )
                for conflict in decision.get('resolved_lower_tier_conflicts', []):
                    print(f"   Resolved against stronger source: {conflict}")

        print(f"✅ Parsed {len(parsed_stories)} stories and {len(whats_hot_items)} What's Hot items from Researcher output")
    except (json.JSONDecodeError, AttributeError) as e:
        raise RuntimeError(
            "Release blocked: Researcher output could not be parsed for deterministic "
            "source ranking"
        ) from e

    if not parsed_stories:
        raise RuntimeError(
            "Release blocked: no structured story candidates were available for source ranking"
        )

    parsed_stories, stale_candidates = filter_fresh_story_candidates(
        parsed_stories,
        current_date,
        max_age_hours=max_age_hours,
        max_source_lag_hours=max_source_lag_hours,
    )
    for rejected in stale_candidates:
        title = rejected["story"].get("title", "Untitled")
        print(f"🟠 Excluded stale candidate before Writer: {title[:70]}")
        for error in rejected["errors"]:
            print(f"   {error}")
    conflict_summary["usable_count"] = len(parsed_stories)
    if len(parsed_stories) < 5:
        _publish_run_summary(conflict_summary, blocked=True)
        raise RuntimeError(
            "Release blocked: fewer than five fresh canonical story candidates "
            f"remain after deterministic filtering ({len(parsed_stories)} available)"
        )
    canonical_stories = list(parsed_stories)

    # 6.6. Deduplicate against recent stories (BEFORE Writer sees them)
    # Event signature first, then hybrid detection for paraphrases the signature misses.
    writer_candidates = list(parsed_stories)
    if parsed_stories and historical_events:
        print(
            f"\n🔍 Deduplication: Checking {len(parsed_stories)} stories against "
            f"{len(recent_stories)} recent stories and {len(recent_whats_hot)} What's Hot items "
            f"from the last {EVENT_DEDUPE_LOOKBACK_DAYS} days..."
        )
        print("   Using event signatures, then hybrid detection (entities + words + embeddings)")

        # Filter out stories that repeat an event from the lookback window,
        # including events that previously appeared only in What's Hot.
        filtered_stories, removed_stories = filter_against_history(
            new_stories=parsed_stories,
            historical_stories=historical_events,
            use_hybrid=True,
            use_embeddings=True,
            verbose=True,
            max_age_days=EVENT_DEDUPE_LOOKBACK_DAYS,
        )

        if removed_stories:
            print(f"\n⚠️ Removed {len(removed_stories)} duplicate stories:")
            for item in removed_stories:
                print(f"   - {item['story'].get('title', 'Untitled')[:60]}...")
                print(f"     Reason: {item['reason']}")

        if len(filtered_stories) < 5:
            conflict_summary["usable_count"] = len(filtered_stories)
            _publish_run_summary(conflict_summary, blocked=True)
            raise RuntimeError(
                "Release blocked: fewer than five fresh, non-duplicate story "
                f"candidates remain ({len(filtered_stories)} available)"
            )
        print(f"✅ {len(filtered_stories)} unique stories passed to Writer")
        writer_input = json.dumps(filtered_stories, indent=2)
        writer_candidates = filtered_stories
    elif parsed_stories:
        print(
            "ℹ️ Historical dedup check succeeded; no recent stories or What's Hot items to compare"
        )
        writer_input = json.dumps(parsed_stories, indent=2)
    else:
        # Fallback to raw output if parsing failed
        writer_input = research_result['output']

    print("\n--- Starting Writer Agent ---")
    writer_payload = writer_input
    final_result_chain = None
    output_json = None
    for writer_attempt in range(1, 3):
        final_result_chain = writer_chain.invoke({"input": writer_payload})

        # 7. Parse writer output and independently generate curiosity
        try:
            output_text = final_result_chain.content.strip().replace("```json", "").replace("```", "").strip()
            output_json = json.loads(output_text)
            verification_errors = unverified_output_errors(output_json.get("news", []))
            if verification_errors:
                raise RuntimeError(
                    "Release blocked by unverified final story:\n- "
                    + "\n- ".join(verification_errors)
                )

            freshness_errors = freshness_output_errors(
                output_json.get("news", []),
                canonical_stories,
                current_date,
                max_age_hours=max_age_hours,
                max_source_lag_hours=max_source_lag_hours,
            )
            if freshness_errors and writer_attempt == 1:
                print("⚠️ Writer selected a stale or mis-sourced story; retrying once")
                writer_payload = (
                    writer_input
                    + "\n\nMANDATORY FRESHNESS CORRECTION:\n- "
                    + "\n- ".join(freshness_errors)
                    + "\nReturn exactly five stories using current, event-aligned canonical sources."
                )
                continue
            if freshness_errors:
                raise RuntimeError(
                    "Release blocked by freshness gate:\n- "
                    + "\n- ".join(freshness_errors)
                )

            selection_errors = required_selection_errors(
                output_json.get("news", []), writer_candidates
            )
            if selection_errors and writer_attempt == 1:
                print("⚠️ Writer omitted the top verified candidate; retrying once")
                writer_payload = (
                    writer_input
                    + "\n\nMANDATORY CORRECTION:\n- "
                    + "\n- ".join(selection_errors)
                    + "\nReturn exactly five stories and include the omitted top candidate."
                )
                continue
            if selection_errors:
                raise RuntimeError(
                    "Release blocked by required-selection gate:\n- "
                    + "\n- ".join(selection_errors)
                )
            break
        except (json.JSONDecodeError, AttributeError, KeyError) as e:
            print("\n--- FAILED to parse writer JSON output. ---")
            print(f"Error: {e}")
            print("Raw Writer Output:")
            print(final_result_chain.content if hasattr(final_result_chain, 'content') else final_result_chain)
            return

    print("\n--- Starting Curiosity Agent ---")
    curiosity_payload = json.dumps(output_json.get('news', []), indent=2)

    curiosity_obj = None
    max_attempts = 6
    min_novelty_threshold = 0.70
    for attempt in range(1, max_attempts + 1):
        try:
            curiosity_result = curiosity_chain.invoke({"input": curiosity_payload})
            curiosity_text = curiosity_result.content.strip().replace("```json", "").replace("```", "").strip()
            candidate = json.loads(curiosity_text)
            candidate_text = candidate.get('text', '').strip() if isinstance(candidate, dict) else ''

            if not candidate_text:
                print(f"⚠️ Curiosity attempt {attempt}/{max_attempts} returned empty text")
                continue

            novelty = curiosity_novelty_score(candidate_text, recent_curiosities)
            too_similar = curiosity_too_similar(candidate_text, recent_curiosities)
            if too_similar or novelty < min_novelty_threshold:
                print(
                    f"⚠️ Curiosity attempt {attempt}/{max_attempts} rejected "
                    f"(too_similar={too_similar}, novelty={novelty:.2f}); retrying"
                )
                continue

            curiosity_obj = {"text": candidate_text}
            print(f"✅ Curiosity accepted on attempt {attempt} with novelty score {novelty:.2f}")
            break
        except Exception as e:
            print(f"⚠️ Curiosity attempt {attempt}/{max_attempts} failed: {e}")

    if not curiosity_obj:
        fallback_text = select_fallback_curiosity(recent_curiosities)
        curiosity_obj = {"text": fallback_text}
        print("⚠️ Using curated fallback curiosity fact after repeated invalid/similar attempts")

    output_json['curiosity'] = curiosity_obj

    # 8. Run the Editor Agent for quality control
    print("\n--- Starting Editor Review ---")
    def review_payload(draft, review_mode):
        return json.dumps(
            {
                "review_mode": review_mode,
                "draft": draft,
                "verified_candidates": writer_candidates,
                "recent_editorial_context": narrative_context,
            },
            indent=2,
        )

    editor_reviews = []
    for review_mode in ("primary", "adversarial"):
        editor_result = editor_chain.invoke({
            "input": review_payload(output_json, review_mode)
        })
        try:
            editor_reviews.append(parse_editor_review(editor_result.content))
        except ValueError as exc:
            raise RuntimeError(
                f"Release blocked: {review_mode} Editor returned an invalid "
                f"review contract: {exc}"
            ) from exc
    editor_review = merge_editor_reviews(*editor_reviews)
    print(f"Editor verdict: {editor_review['verdict']}")
    for issue in editor_review["style_issues"]:
        print(f"ℹ️ Nonblocking Editor suggestion: {issue['instruction']}")

    if editor_review["verdict"] == "NEEDS_REVISION":
        issue_lines = blocking_issue_lines(editor_review)
        print("\n⚠️ Editor found release-blocking issues; attempting one revision:")
        for issue in issue_lines:
            print(f"   - {issue}")

        revised_result = revision_chain.invoke({
            "feedback": json.dumps(editor_review, indent=2),
            "draft": json.dumps(output_json, indent=2),
            "candidates": writer_input,
        })
        try:
            revised_text = revised_result.content.strip().replace("```json", "").replace("```", "").strip()
            revised_json = json.loads(revised_text)
        except (json.JSONDecodeError, AttributeError) as exc:
            raise RuntimeError(
                "Release blocked: Editor-required revision returned invalid JSON"
            ) from exc

        if not (
            isinstance(revised_json, dict)
            and isinstance(revised_json.get('news'), list)
            and len(revised_json['news']) == 5
        ):
            raise RuntimeError(
                "Release blocked: Editor-required revision returned an invalid shape or story count"
            )

        revision_errors = revision_output_errors(
            revised_json['news'],
            canonical_stories,
            writer_candidates,
            current_date,
            max_age_hours=max_age_hours,
            max_source_lag_hours=max_source_lag_hours,
        )
        if revision_errors:
            raise RuntimeError(
                "Release blocked: Editor-required revision failed a deterministic gate:\n- "
                + "\n- ".join(revision_errors)
            )

        print("\n--- Starting Post-Revision Editor Review ---")
        post_revision_result = editor_chain.invoke({
            "input": review_payload(revised_json, "post_revision")
        })
        try:
            post_revision_review = parse_editor_review(post_revision_result.content)
        except ValueError as exc:
            raise RuntimeError(
                "Release blocked: post-revision Editor returned an invalid review "
                f"contract: {exc}"
            ) from exc

        print(f"Post-revision Editor verdict: {post_revision_review['verdict']}")
        if post_revision_review["verdict"] != "PASS":
            raise RuntimeError(
                "Release blocked: factual Editor issues remain after one revision:\n- "
                + "\n- ".join(blocking_issue_lines(post_revision_review))
            )
        for issue in post_revision_review["style_issues"]:
            print(f"ℹ️ Nonblocking post-revision suggestion: {issue['instruction']}")

        output_json = revised_json
        print("✅ Applied and re-approved one Editor-required revision")

    # 9. Save the final output to a file
    try:
        # Safety net: Within-day deduplication only
        # Historical dedup is now handled BEFORE the Writer (see step 6.6)
        # This catches only nearly identical copies that might slip through
        if 'news' in output_json and isinstance(output_json['news'], list):
            verification_errors = unverified_output_errors(output_json['news'])
            if verification_errors:
                raise RuntimeError(
                    "Release blocked by final source-verification gate:\n- "
                    + "\n- ".join(verification_errors)
                )
            if canonical_stories:
                source_errors = validate_canonical_sources(output_json['news'], canonical_stories)
                if source_errors:
                    raise RuntimeError(
                        "Release blocked by canonical source gate:\n- " + "\n- ".join(source_errors)
                    )
                freshness_errors = freshness_output_errors(
                    output_json['news'],
                    canonical_stories,
                    current_date,
                    max_age_hours=max_age_hours,
                    max_source_lag_hours=max_source_lag_hours,
                )
                if freshness_errors:
                    raise RuntimeError(
                        "Release blocked by final freshness gate:\n- "
                        + "\n- ".join(freshness_errors)
                    )
            selection_errors = required_selection_errors(output_json['news'], writer_candidates)
            if selection_errors:
                raise RuntimeError(
                    "Release blocked by final required-selection gate:\n- "
                    + "\n- ".join(selection_errors)
                )

            original_count = len(output_json['news'])
            output_json['news'] = deduplicate_stories(output_json['news'], similarity_threshold=0.9)
            final_count = len(output_json['news'])

            if original_count != final_count:
                print(f"⚠️ Safety net: Removed {original_count - final_count} near-identical stories from final output")

        # Cross-section and 7-day event dedup for What's Hot.
        if whats_hot_items:
            filtered_hot, removed_hot = deduplicate_whats_hot_against_news(
                news_items=output_json.get('news', []),
                whats_hot_items=whats_hot_items,
            )
            filtered_hot, removed_events = filter_whats_hot_against_history(
                filtered_hot,
                list(output_json.get('news', [])) + historical_events,
                max_age_days=EVENT_DEDUPE_LOOKBACK_DAYS,
            )
            output_json['whats_hot'] = filtered_hot

            if removed_hot:
                print(f"⚠️ Removed {len(removed_hot)} What's Hot items duplicated in Top News")
                for entry in removed_hot:
                    item = entry.get('item', {})
                    company = item.get('company', 'Unknown company') if isinstance(item, dict) else 'Unknown company'
                    print(f"   - {company}: {entry.get('reason', 'duplicate')}")
            if removed_events:
                print(
                    f"⚠️ Removed {len(removed_events)} What's Hot items that repeat "
                    f"an event from the last {EVENT_DEDUPE_LOOKBACK_DAYS} days"
                )
                for entry in removed_events:
                    item = entry.get('item', {})
                    company = item.get('company', 'Unknown company') if isinstance(item, dict) else 'Unknown company'
                    print(f"   - {company}: {entry.get('reason', 'duplicate')}")

            print(f"✅ Added {len(filtered_hot)} items to What's Hot section")
        else:
            output_json['whats_hot'] = []
            print("ℹ️ No items for What's Hot section")

        # Defence in depth: notes must not survive in news, perspective,
        # curiosity, or What's Hot, even if an upstream prompt is ignored.
        output_json = sanitize_published_newsletter(output_json)
        blank_stories = [
            f"story {index + 1}"
            for index, story in enumerate(output_json.get("news") or [])
            if not str(story.get("title") or "").strip() or not str(story.get("body") or "").strip()
        ]
        if blank_stories:
            raise RuntimeError(
                "Release blocked: internal verification notes were the only copy in "
                + ", ".join(blank_stories)
            )

        output_path = "web/public/newsletter.json"
        with open(output_path, 'w') as f:
            json.dump(output_json, f, indent=2)

        updated_curiosity_history = merge_curiosity_histories(
            [{"date": datetime.now().strftime("%Y-%m-%d"), "text": output_json['curiosity'].get('text', '')}],
            curiosity_history,
        )
        save_local_curiosity_history(updated_curiosity_history, limit=365)

        evidence_records = build_evidence_records(
            get_observations(),
            config,
            researched_candidates=canonical_stories,
            published_news=output_json.get("news", []),
        )
        evidence_path = write_evidence_artifact(
            evidence_records, "ai/output/theme_evidence.json"
        )
        persisted = persist_evidence_records(
            evidence_records,
            strict=os.getenv("TPN_EVIDENCE_STRICT", "").lower() in {"1", "true", "yes"},
        )
        print(
            f"THEME_EVIDENCE captured={len(evidence_records)} "
            f"persisted={persisted} artifact={evidence_path}"
        )

        conflict_summary["usable_count"] = len(writer_candidates)
        _publish_run_summary(conflict_summary, blocked=False)

        print(f"\n--- Newsletter successfully saved to {output_path} ---")
        print("Final JSON output:")
        print(json.dumps(output_json, indent=2))
        
    except (json.JSONDecodeError, AttributeError, KeyError) as e:
        print(f"\n--- FAILED to parse or save the final JSON. ---")
        print(f"Error: {e}")
        print("Raw AI Output:")
        # Print the raw content for debugging
        print(final_result_chain.content if hasattr(final_result_chain, 'content') else final_result_chain)

if __name__ == "__main__":
    main()
