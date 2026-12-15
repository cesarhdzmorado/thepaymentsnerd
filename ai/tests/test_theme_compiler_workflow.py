import unittest
from pathlib import Path


REPOSITORY_ROOT = Path(__file__).resolve().parents[2]


class ThemeCompilerWorkflowTests(unittest.TestCase):
    def test_compiler_uses_search_free_requirements(self):
        workflow = (
            REPOSITORY_ROOT / ".github/workflows/theme_compiler.yml"
        ).read_text(encoding="utf-8")
        requirements = (
            REPOSITORY_ROOT / "ai/requirements-theme-compiler.txt"
        ).read_text(encoding="utf-8")

        self.assertIn(
            "pip install -r ai/requirements-theme-compiler.txt",
            workflow,
        )
        self.assertIn("runs-on: ubuntu-24.04", workflow)
        self.assertIn("THEME_COMPILER_FRESHNESS: warn", workflow)
        self.assertIn("python -m unittest discover -s ai/tests -v", workflow)
        active_requirements = [
            line.strip()
            for line in requirements.splitlines()
            if line.strip() and not line.lstrip().startswith("#")
        ]
        self.assertFalse(
            any(line.startswith("duckduckgo-search") for line in active_requirements)
        )


if __name__ == "__main__":
    unittest.main()
