import tempfile
import unittest
from pathlib import Path

from ai.src.editorial_taste import DEFAULT_TASTE_PATH, load_editorial_taste


class TestEditorialTaste(unittest.TestCase):
    def test_committed_taste_is_valid_and_compact(self):
        text = load_editorial_taste()
        self.assertIn("Prefer broad industry consequence", text)
        self.assertIn("How to use this file", text)
        self.assertLess(len(text), 9_000)

    def test_default_path_points_to_repository_document(self):
        self.assertTrue(DEFAULT_TASTE_PATH.is_file())
        self.assertEqual(DEFAULT_TASTE_PATH.name, "editorial-taste.md")

    def test_missing_required_heading_fails_closed(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "taste.md"
            path.write_text("# Editorial taste\n\nNo rules here.\n", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "missing required headings"):
                load_editorial_taste(path)

    def test_missing_file_fails_closed(self):
        with self.assertRaises(FileNotFoundError):
            load_editorial_taste(Path("/tmp/nonexistent-editorial-taste.md"))


if __name__ == "__main__":
    unittest.main()
