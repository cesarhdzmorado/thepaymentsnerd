import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from src.tools import sanitize_published_newsletter, strip_internal_notes


# Descriptions taken from published newsletter.json history.
LEAKED = {
    "dbs": (
        "Launches tokenized physical gold from one gram; details require primary-source verification.",
        "Launches tokenized physical gold from one gram.",
    ),
    "dtcc": (
        "Announce planned 2027 onchain proxy voting for tokenized equities; feed-only verification.",
        "Announce planned 2027 onchain proxy voting for tokenized equities.",
    ),
    "thunes": (
        "Agrees to acquire Januar for stablecoin–fiat interoperability; original announcement date requires verification.",
        "Agrees to acquire Januar for stablecoin–fiat interoperability.",
    ),
    "deutsche": (
        "Received unconditional EU clearance for its planned Allfunds acquisition; completion unconfirmed.",
        "Received unconditional EU clearance for its planned Allfunds acquisition.",
    ),
    "bill": (
        "WSJ reports approximately $6 billion acquisition involving TPG and Corpay; completion unverified.",
        "WSJ reports approximately $6 billion acquisition involving TPG and Corpay.",
    ),
    "synctera": (
        "Raises $24.5 million for embedded-banking infrastructure; detailed financing terms remain unverified.",
        "Raises $24.5 million for embedded-banking infrastructure.",
    ),
    "revolut": (
        "Receives New Zealand banking licence; operational launch scope remains unverified.",
        "Receives New Zealand banking licence.",
    ),
}

KEPT = (
    "Extends in-app caller verification to all 26 operating markets.",
    "Completes integration linking product-specific digital offers with verified retail purchases.",
    "Launches banking identity suite; AgentKit remains beta, while Zoom verification becomes generally available.",
    "Raises $3M for verification infrastructure",
    "Raises $35M to verify AI agents.",
    "Integrated Movitz verification-of-payee technology into Nello Pay in Finland.",
    "Merger with Veridas to expand identity verification services",
    "The ECB agreed to reuse European Payments Council standards covering QR codes and verification of payee for the digital euro. For banks and PSPs, relevant existing components include QR-code payload generation.",
)


class TestStripInternalNotes(unittest.TestCase):
    def test_published_whats_hot_leaks_keep_the_fact(self):
        for name, (raw, expected) in LEAKED.items():
            with self.subTest(name=name):
                self.assertEqual(strip_internal_notes(raw), expected)
                self.assertNotIn("verif", strip_internal_notes(raw).lower())
                self.assertNotIn("unconfirm", strip_internal_notes(raw).lower())

    def test_product_verification_language_is_unchanged(self):
        for text in KEPT:
            with self.subTest(text=text):
                self.assertEqual(strip_internal_notes(text), text)

    def test_note_only_copy_is_removed(self):
        self.assertEqual(
            strip_internal_notes("The article text was not supplied for verification."),
            "",
        )
        self.assertEqual(strip_internal_notes("feed-only verification."), "")

    def test_trailing_sentence_is_removed_from_a_story(self):
        raw = (
            "DBS launched tokenized physical gold from one gram. "
            "Details require primary-source verification."
        )
        self.assertEqual(
            strip_internal_notes(raw),
            "DBS launched tokenized physical gold from one gram.",
        )

    def test_comma_note_keeps_the_factual_head(self):
        raw = "Announce planned 2027 onchain proxy voting for tokenized equities, feed-only verification."
        self.assertEqual(
            strip_internal_notes(raw),
            "Announce planned 2027 onchain proxy voting for tokenized equities.",
        )

    def test_second_pass_is_stable(self):
        cleaned = strip_internal_notes(LEAKED["dbs"][0])
        self.assertEqual(strip_internal_notes(cleaned), cleaned)


class TestSanitizePublishedNewsletter(unittest.TestCase):
    def test_whats_hot_stories_and_curiosity_are_cleaned(self):
        newsletter = {
            "news": [{
                "title": "UK tokenization roadmap",
                "body": (
                    "The UK set a mid-2028 timetable. "
                    "The article text was not supplied for verification."
                ),
            }],
            "perspective": "Settlement design is the thread. Details require primary-source verification.",
            "curiosity": {
                "text": "In 1974, ACH rules began carrying remittance data. Completion unverified.",
            },
            "whats_hot": [
                {
                    "company": "DBS",
                    "description": LEAKED["dbs"][0],
                    "source_url": "https://www.theblock.co/news/business/2026-12-08-dbs-tokenized-physical-gold-451224",
                },
                {
                    "company": "DTCC / Broadridge",
                    "description": LEAKED["dtcc"][0],
                    "source_url": "https://www.theblock.co/news/business/2026-12-07-dtcc-broadridge-onchain-proxy-voting-tokenized-equities-451118",
                },
                {
                    "company": "Glia",
                    "description": "Launches reusable authentication policies for AI-enabled banking workflows.",
                },
                {
                    "company": "Placeholder",
                    "description": "feed-only verification.",
                },
            ],
        }

        cleaned = sanitize_published_newsletter(newsletter)

        self.assertEqual(
            cleaned["news"][0]["body"],
            "The UK set a mid-2028 timetable.",
        )
        self.assertEqual(cleaned["perspective"], "Settlement design is the thread.")
        self.assertEqual(
            cleaned["curiosity"]["text"],
            "In 1974, ACH rules began carrying remittance data.",
        )
        self.assertEqual(
            [item["company"] for item in cleaned["whats_hot"]],
            ["DBS", "DTCC / Broadridge", "Glia"],
        )
        self.assertEqual(cleaned["whats_hot"][0]["description"], LEAKED["dbs"][1])
        self.assertEqual(cleaned["whats_hot"][1]["description"], LEAKED["dtcc"][1])
        self.assertEqual(
            cleaned["whats_hot"][0]["source_url"],
            newsletter["whats_hot"][0]["source_url"],
        )

    def test_pipeline_strips_notes_before_publish(self):
        source = (Path(__file__).resolve().parents[1] / "src" / "main.py").read_text(encoding="utf-8")
        self.assertIn("sanitize_published_newsletter", source)
        self.assertIn("feed-only verification", source)
        self.assertIn("What's Hot bypasses the writer and editor", source)


if __name__ == "__main__":
    unittest.main()
