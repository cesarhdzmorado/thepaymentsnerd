"""Bounded Researcher loop with a guaranteed final synthesis step.

The daily Researcher is a tool-calling agent. Left unbounded, it can spend the
entire AgentExecutor iteration cap on more searches and scrapes, then return
``Agent stopped due to iteration limit or time limit.`` The parser extracts zero
stories from that string and the release gate blocks the edition.

This module wraps the research tools with a hard call budget, records the
evidence those tools already returned, and — whenever the loop hits the budget
or exits without structured candidates — runs one tool-free synthesis pass that
emits parseable JSON for the existing source-ranking boundary.
"""

from __future__ import annotations

import json
import re
import threading
from typing import Any, Callable, Dict, Iterable, List, Optional, Sequence

from langchain_core.tools import StructuredTool


# Twelve configured RSS feeds plus follow-up searches and scrapes. Successful
# editions finish well inside this; the 24 Dec and 27 Dec loops did not.
RESEARCHER_MAX_TOOL_CALLS = 48
# Stay below AgentExecutor's default cap of 15 so synthesis still has a turn
# after the research loop stops.
RESEARCHER_MAX_ITERATIONS = 12

_MAX_EVIDENCE_CHARS = 28000
_MAX_OBSERVATION_CHARS = 1200
_STORY_HEADER_RE = re.compile(r"STORY\s*\[?\d+\]?", re.IGNORECASE)
_ITERATION_STOP_MARKERS = (
    "agent stopped due to iteration limit",
    "agent stopped due to max iterations",
    "agent stopped due to time limit",
)

SYNTHESIS_SYSTEM_PROMPT = """You are the final synthesis step for the /thepaymentsnerd Researcher.

The research loop has already gathered evidence and must stop calling tools.
Write structured story candidates from THAT evidence only. Do not invent URLs,
dates, figures, or events that are not present in the evidence.

Return ONLY valid JSON with this shape:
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

Rules:
- Prefer up to 15 PASS stories with a real source URL and a YYYY-MM-DD event date.
- Keep only facts supported by the evidence. Omit a story rather than guess.
- If a field is missing, use "" for strings and 0 for scores.
- If no What's Hot items are supported, return an empty array.
- No markdown fences and no commentary outside the JSON object.
"""


class ToolBudgetExceeded(RuntimeError):
    """The Researcher reached the hard tool-call budget."""


class ToolCallBudget:
    """Thread-safe hard cap on Researcher tool calls."""

    def __init__(self, limit: int = RESEARCHER_MAX_TOOL_CALLS):
        if limit < 1:
            raise ValueError("tool-call budget must be at least 1")
        self.limit = int(limit)
        self.used = 0
        self._lock = threading.Lock()

    @property
    def remaining(self) -> int:
        with self._lock:
            return max(0, self.limit - self.used)

    @property
    def exhausted(self) -> bool:
        return self.remaining == 0

    def acquire(self) -> bool:
        """Reserve one tool call. Return False when the budget is already spent."""
        with self._lock:
            if self.used >= self.limit:
                return False
            self.used += 1
            return True


class ResearchTrace:
    """In-memory log of tool inputs and truncated outputs."""

    def __init__(self) -> None:
        self.steps: List[Dict[str, str]] = []
        self._lock = threading.Lock()

    def record(self, tool_name: str, tool_input: Any, tool_output: Any) -> None:
        with self._lock:
            self.steps.append(
                {
                    "tool": str(tool_name or ""),
                    "input": _stringify(tool_input),
                    "output": _truncate(_stringify(tool_output), _MAX_OBSERVATION_CHARS),
                }
            )


def wrap_tools_with_budget(
    tools: Sequence[Any],
    budget: ToolCallBudget,
    trace: Optional[ResearchTrace] = None,
) -> List[Any]:
    """Return copies of ``tools`` that refuse to run after the hard budget."""
    wrapped = []
    for original in tools:
        wrapped.append(_wrap_one_tool(original, budget, trace))
    return wrapped


def _wrap_one_tool(
    original: Any,
    budget: ToolCallBudget,
    trace: Optional[ResearchTrace],
) -> StructuredTool:
    def _run(**kwargs: Any) -> Any:
        if not budget.acquire():
            raise ToolBudgetExceeded(
                "Researcher tool-call budget exhausted "
                f"({budget.limit} calls). Stop calling tools and synthesise "
                "story candidates from the evidence already gathered."
            )
        result = original.invoke(kwargs)
        if trace is not None:
            trace.record(getattr(original, "name", "tool"), kwargs, result)
        return result

    return StructuredTool.from_function(
        func=_run,
        name=original.name,
        description=original.description,
        args_schema=getattr(original, "args_schema", None),
    )


def message_text(value: Any) -> str:
    """Normalise LangChain message content, dict results, or raw strings."""
    if value is None:
        return ""
    if isinstance(value, str):
        return value
    if isinstance(value, dict):
        if "output" in value:
            return message_text(value.get("output"))
        if "content" in value:
            return message_text(value.get("content"))
        return json.dumps(value, ensure_ascii=False)
    content = getattr(value, "content", None)
    if content is not None and content is not value:
        return message_text(content)
    if isinstance(value, list):
        parts = []
        for item in value:
            if isinstance(item, dict) and item.get("type") == "text":
                parts.append(str(item.get("text") or ""))
            else:
                parts.append(message_text(item) if not isinstance(item, str) else item)
        return "".join(parts)
    return str(value)


def parse_json_payload(text: str) -> Optional[Dict[str, Any]]:
    """Parse a JSON object from model output, including fenced payloads."""
    raw = (text or "").strip()
    if not raw:
        return None
    cleaned = raw.replace("```json", "").replace("```", "").strip()
    candidates = [cleaned]
    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start != -1 and end > start:
        candidates.append(cleaned[start : end + 1])
    for candidate in candidates:
        try:
            parsed = json.loads(candidate)
        except json.JSONDecodeError:
            continue
        if isinstance(parsed, dict):
            return parsed
    return None


def structured_stories(payload: Optional[Dict[str, Any]]) -> List[dict]:
    """Return story dicts that have at least a title or source URL."""
    if not isinstance(payload, dict):
        return []
    stories = payload.get("stories")
    if not isinstance(stories, list):
        return []
    usable = []
    for story in stories:
        if not isinstance(story, dict):
            continue
        title = str(story.get("title") or "").strip()
        source_url = str(story.get("source_url") or "").strip()
        if title or source_url:
            usable.append(story)
    return usable


def has_structured_story_candidates(text: str) -> bool:
    """True when the Researcher already emitted parseable stories or STORY blocks."""
    raw = (text or "").strip()
    if not raw:
        return False
    lowered = raw.lower()
    if any(marker in lowered for marker in _ITERATION_STOP_MARKERS):
        return False
    payload = parse_json_payload(raw)
    if structured_stories(payload):
        return True
    return bool(_STORY_HEADER_RE.search(raw) and re.search(r"Source:\s*", raw, re.IGNORECASE))


def format_research_evidence(
    *,
    trace: Optional[ResearchTrace] = None,
    observations: Optional[Iterable[dict]] = None,
    intermediate_steps: Optional[Iterable[Any]] = None,
    loop_output: str = "",
) -> str:
    """Build a bounded evidence packet for the tool-free synthesis step."""
    sections: List[str] = []

    if loop_output and not has_structured_story_candidates(loop_output):
        sections.append("LOOP OUTPUT:\n" + _truncate(loop_output, 1500))

    recorded = list(trace.steps) if trace is not None else []
    if recorded:
        lines = ["TOOL EVIDENCE:"]
        for index, step in enumerate(recorded, 1):
            lines.append(
                f"{index}. {step.get('tool')}: {step.get('input')}\n{step.get('output')}"
            )
        sections.append("\n\n".join(lines))

    rss_rows = [row for row in (observations or []) if isinstance(row, dict)]
    if rss_rows:
        lines = ["RSS OBSERVATIONS:"]
        for row in rss_rows:
            title = str(row.get("title") or "").strip()
            url = str(row.get("source_url") or "").strip()
            published = str(row.get("published") or "").strip()
            summary = _truncate(str(row.get("summary") or "").strip(), 280)
            feed = str(row.get("feed_title") or row.get("feed_url") or "").strip()
            lines.append(
                f"- {title} | {url} | {published} | {feed}\n  {summary}".rstrip()
            )
        sections.append("\n".join(lines))

    if intermediate_steps:
        lines = ["INTERMEDIATE STEPS:"]
        for index, step in enumerate(intermediate_steps, 1):
            action, observation = _split_intermediate_step(step)
            tool_name = getattr(action, "tool", None) or (
                action.get("tool") if isinstance(action, dict) else ""
            )
            tool_input = getattr(action, "tool_input", None) or (
                action.get("tool_input") if isinstance(action, dict) else action
            )
            lines.append(
                f"{index}. {tool_name}: {_stringify(tool_input)}\n"
                f"{_truncate(_stringify(observation), _MAX_OBSERVATION_CHARS)}"
            )
        sections.append("\n\n".join(lines))

    packet = "\n\n".join(section for section in sections if section).strip()
    return _truncate(packet, _MAX_EVIDENCE_CHARS)


def decode_researcher_payload(
    research_output: str,
    parser_invoke: Optional[Callable[[str], Any]] = None,
) -> Dict[str, Any]:
    """Load stories from synthesis JSON, or from the free-text parser chain.

    Raises json.JSONDecodeError or AttributeError when neither path yields JSON,
    matching the existing release-block behaviour in ``main``.
    """
    payload = parse_json_payload(research_output)
    if structured_stories(payload) or (
        isinstance(payload, dict) and isinstance(payload.get("stories"), list)
    ):
        payload.setdefault("stories", [])
        payload.setdefault("whats_hot", [])
        return payload

    if parser_invoke is None:
        raise json.JSONDecodeError("Researcher output was not structured JSON", research_output or "", 0)

    parsed_text = message_text(parser_invoke(research_output))
    payload = parse_json_payload(parsed_text)
    if payload is None:
        raise json.JSONDecodeError("Parser output was not structured JSON", parsed_text or "", 0)
    payload.setdefault("stories", [])
    payload.setdefault("whats_hot", [])
    return payload


def run_researcher_with_synthesis(
    executor: Any,
    synthesizer: Callable[[str, str], Any],
    invoke_input: Dict[str, Any],
    *,
    budget: ToolCallBudget,
    trace: ResearchTrace,
    observations_fn: Optional[Callable[[], List[dict]]] = None,
) -> Dict[str, Any]:
    """Run the Researcher loop and synthesise JSON candidates when needed."""
    loop_error: Optional[BaseException] = None
    result: Dict[str, Any] = {"output": "", "intermediate_steps": []}

    try:
        invoked = executor.invoke(invoke_input)
        if isinstance(invoked, dict):
            result = invoked
        else:
            result = {"output": invoked, "intermediate_steps": []}
    except ToolBudgetExceeded as exc:
        loop_error = exc
        print(f"⏹️ {exc}")
    except Exception as exc:
        loop_error = exc
        print(f"⚠️ Researcher loop exited with {type(exc).__name__}: {exc}")

    output = message_text(result.get("output") if isinstance(result, dict) else result)
    if loop_error is None and has_structured_story_candidates(output):
        result = dict(result)
        result["output"] = output
        result["synthesized"] = False
        result["tool_calls"] = budget.used
        return result

    reason = _synthesis_reason(loop_error, budget, output)
    print(f"🧪 Researcher final synthesis: {reason}")
    observations = observations_fn() if observations_fn is not None else []
    evidence = format_research_evidence(
        trace=trace,
        observations=observations,
        intermediate_steps=result.get("intermediate_steps") if isinstance(result, dict) else None,
        loop_output=output,
    )
    synthesized = message_text(synthesizer(evidence, reason))
    if not has_structured_story_candidates(synthesized):
        if loop_error is not None:
            raise loop_error
        raise RuntimeError(
            "Release blocked: Researcher synthesis did not emit structured story candidates"
        )

    return {
        "output": synthesized,
        "intermediate_steps": result.get("intermediate_steps") if isinstance(result, dict) else [],
        "synthesized": True,
        "synthesis_reason": reason,
        "tool_calls": budget.used,
    }


def _synthesis_reason(
    loop_error: Optional[BaseException],
    budget: ToolCallBudget,
    output: str,
) -> str:
    if isinstance(loop_error, ToolBudgetExceeded) or budget.exhausted:
        return (
            f"hard tool-call budget reached ({budget.used}/{budget.limit}); "
            "synthesise from evidence already gathered"
        )
    if loop_error is not None:
        return (
            f"research loop exited with {type(loop_error).__name__}; "
            "synthesise from evidence already gathered"
        )
    if not (output or "").strip():
        return "research loop returned empty output; synthesise from evidence already gathered"
    return (
        "research loop exited without structured story candidates; "
        "synthesise from evidence already gathered"
    )


def _split_intermediate_step(step: Any) -> tuple:
    if isinstance(step, (list, tuple)) and len(step) == 2:
        return step[0], step[1]
    return step, ""


def _stringify(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, str):
        return value
    try:
        return json.dumps(value, ensure_ascii=False, default=str)
    except TypeError:
        return str(value)


def _truncate(text: str, limit: int) -> str:
    if len(text) <= limit:
        return text
    return text[: max(0, limit - 1)].rstrip() + "…"
