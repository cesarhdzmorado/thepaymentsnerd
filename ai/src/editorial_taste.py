"""Load the compact editorial standard shared by production and evals."""

from __future__ import annotations

from pathlib import Path
from typing import Union


REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_TASTE_PATH = REPO_ROOT / "docs/business-context/editorial-taste.md"
REQUIRED_HEADINGS = ("## Current ranking rules", "## How to use this file")
MAX_RUNTIME_CHARS = 9_000


def load_editorial_taste(path: Union[Path, str] = DEFAULT_TASTE_PATH) -> str:
    """Return a validated, bounded editorial standard for model prompts."""
    taste_path = Path(path)
    text = taste_path.read_text(encoding="utf-8").strip()
    missing = [heading for heading in REQUIRED_HEADINGS if heading not in text]
    if missing:
        raise ValueError(f"Editorial taste is missing required headings: {missing}")
    if len(text) > MAX_RUNTIME_CHARS:
        raise ValueError(
            f"Editorial taste is too large for the runtime prompt: "
            f"{len(text)} > {MAX_RUNTIME_CHARS} characters"
        )
    return text
