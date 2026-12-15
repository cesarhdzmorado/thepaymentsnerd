import sys
import time
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from src.tools import (
    _filter_recent_entries,
    apply_source_conflict_policy,
    consolidate_story_sources,
    filter_fresh_story_candidates,
    format_run_summary,
    freshness_output_errors,
    InsufficientStoryCandidates,
    is_generic_source_url,
    rank_stories_for_selection,
    required_selection_errors,
    revision_output_errors,
    source_authority_tier,
    source_conflict_errors,
    unverified_output_errors,
    validate_canonical_sources,
)


class TestSourceRanking(unittest.TestCase):
    def test_incident_is_not_boosted_by_keywords_or_exposure_amount(self):
        binance = {
            "title": "Binance halts withdrawals after record $6.3bn heist",
            "body": (
                "Binance halted withdrawals after a breach. Another report measured "
                "up to $5.8 billion in suspicious outflows; the final loss is unsettled."
            ),
            "source_name": "Financial Times",
            "source_url": "https://www.ft.com/content/binance-heist",
            "final_score": 21,
        }
        routine = [
            {
                "title": f"Company {index} announces a strategic expansion",
                "body": "The company announced a routine corporate development.",
                "source_name": "Finextra",
                "source_url": f"https://www.finextra.com/newsarticle/{index}/routine",
                "final_score": score,
            }
            for index, score in enumerate((26, 25, 24, 24, 23, 23), start=1)
        ]

        ranked = rank_stories_for_selection(routine + [binance])

        selected = next(story for story in ranked if story["source_url"] == binance["source_url"])
        self.assertEqual(selected["selection_score"], 21)
        self.assertNotIn(binance["source_url"], [story["source_url"] for story in ranked[:5]])

    def test_binance_reports_consolidate_to_one_canonical_incident(self):
        ft = {
            "title": "Binance halts withdrawals after record $6.3bn heist",
            "body": "Binance halted withdrawals after a compromised laptop caused a breach.",
            "source_name": "Financial Times",
            "source_url": "https://www.ft.com/content/binance-heist",
            "final_score": 27,
        }
        the_block = {
            "title": "Binance investigating hack as suspicious outflows reach up to $5.8 billion",
            "body": "Binance is investigating suspicious outflows after a security incident.",
            "source_name": "The Block",
            "source_url": "https://www.theblock.co/news/binance-hack",
            "final_score": 27,
        }

        stories, decisions = consolidate_story_sources([the_block, ft])

        self.assertEqual(len(stories), 1)
        self.assertEqual(stories[0]["source_url"], ft["source_url"])
        self.assertEqual(len(decisions), 1)
        self.assertEqual(source_conflict_errors(decisions), [])

    def test_release_gate_rejects_omitted_top_ranked_candidate(self):
        candidates = rank_stories_for_selection([
            {
                "title": "FedNow expands cross-border capabilities",
                "source_name": "PYMNTS",
                "source_url": "https://www.pymnts.com/fednow-cross-border",
                "final_score": 27,
            },
            {
                "title": "Routine product update",
                "source_name": "Finextra",
                "source_url": "https://www.finextra.com/routine-product",
                "final_score": 22,
            },
        ])
        published = [{
            "title": "Routine product update",
            "source": {"name": "Finextra", "url": candidates[1]["source_url"]},
        }]

        errors = required_selection_errors(published, candidates)

        self.assertEqual(len(errors), 1)
        self.assertIn("Top-ranked candidate omitted", errors[0])

    def test_release_gate_rejects_unverified_editorial_caveat(self):
        stories = [{
            "title": "Bank fine remains unverified",
            "body": "The article text was not supplied for verification.",
        }]
        self.assertTrue(unverified_output_errors(stories))

    def test_release_gate_allows_attributed_uncertainty(self):
        stories = [{
            "title": "Visa applies for domestic clearing approval",
            "body": "The regulator has not announced a commercial launch date.",
            "source": {
                "name": "Finextra",
                "url": "https://www.finextra.com/newsarticle/48584/visa-secures-china-card-business-green-light",
            },
        }]
        self.assertEqual(unverified_output_errors(stories), [])

    def test_generic_official_index_does_not_outrank_specific_ft_article(self):
        treasury_index = {
            "title": "Bank of America enforcement action",
            "body": "Treasury enforcement action involving Bank of America.",
            "source_name": "U.S. Treasury",
            "source_url": "https://home.treasury.gov/news/press-releases",
        }
        self.assertTrue(is_generic_source_url(treasury_index))
        self.assertGreater(source_authority_tier(treasury_index), source_authority_tier(self.ft))

    def test_specific_article_outranks_date_aligned_generic_index(self):
        story = {
            "title": "FedNow enables cross-border transaction capabilities",
            "body": "FedNow will support intermediary-led cross-border transactions.",
            "event_date": "2026-12-04",
            "final_score": 27,
            "source_candidates": [
                {
                    "name": "Federal Reserve Financial Services",
                    "url": "https://www.frbservices.org/news/press-releases",
                    "title": "FedNow enables cross-border transaction capabilities",
                    "publication_date": "2026-12-04",
                },
                {
                    "name": "PYMNTS",
                    "url": "https://www.pymnts.com/news/cross-border-payments/fednow-launch/",
                    "title": "FedNow cross-border capabilities launch January 4",
                    "summary": "A specific article explains the launch and intermediary model.",
                },
            ],
        }

        stories, decisions = consolidate_story_sources([story])

        self.assertEqual(stories[0]["source_name"], "PYMNTS")
        self.assertEqual(decisions[0]["selected"]["name"], "PYMNTS")

    def test_release_gate_rejects_generic_source_page(self):
        stories = [{
            "title": "Upgrade applies for a bank charter",
            "body": "Upgrade applied for an industrial bank charter.",
            "source": {"name": "Upgrade", "url": "https://www.upgrade.com/press/"},
        }]
        self.assertTrue(unverified_output_errors(stories))

    def setUp(self):
        self.banking_dive = {
            "title": "BofA Hit With $1.21B OCC Fine for Lapses in AML Transaction Monitoring",
            "body": "Bank of America was fined $1.21 billion by the OCC for AML failures.",
            "source_name": "Banking Dive",
            "source_url": "https://www.bankingdive.com/news/bofa-fined-1-21-billion/832915/",
            "final_score": 24,
        }
        self.ft = {
            "title": "Bank of America fined $1.2bn over money laundering failures",
            "body": (
                "The US Treasury action combined penalties involving FinCEN, the OCC and OFAC "
                "after more than $5bn in suspicious transactions went unreported."
            ),
            "source_name": "Financial Times",
            "source_url": "https://www.ft.com/content/bofa-money-laundering-fine",
            "final_score": 22,
        }

    def test_bofa_regression_prefers_ft_over_trade_press(self):
        stories, decisions = consolidate_story_sources([self.banking_dive, self.ft])

        self.assertEqual(len(stories), 1)
        self.assertEqual(stories[0]["source_name"], "Financial Times")
        self.assertIn("FinCEN", stories[0]["body"])
        self.assertEqual(decisions[0]["rejected"][0]["name"], "Banking Dive")
        self.assertEqual(source_conflict_errors(decisions), [])
        self.assertTrue(decisions[0]["resolved_lower_tier_conflicts"])

    def test_source_choice_is_independent_of_feed_order(self):
        forward, _ = consolidate_story_sources([self.banking_dive, self.ft])
        reverse, _ = consolidate_story_sources([self.ft, self.banking_dive])

        self.assertEqual(forward[0]["source_url"], reverse[0]["source_url"])
        self.assertEqual(forward[0]["source_url"], self.ft["source_url"])

    def test_official_source_beats_ft(self):
        official = dict(self.ft)
        official.update({
            "source_name": "Office of the Comptroller of the Currency",
            "source_url": "https://www.occ.gov/news-issuances/news-releases/2026/example.html",
        })

        stories, _ = consolidate_story_sources([self.ft, official])

        self.assertEqual(source_authority_tier(stories[0]), 0)
        self.assertEqual(stories[0]["source_name"], "Office of the Comptroller of the Currency")

    def test_specialist_exclusive_is_not_suppressed(self):
        exclusive = {
            "title": "Regional PSP launches instant-settlement API",
            "body": "A regional payments provider launched a new instant-settlement API.",
            "source_name": "Finextra",
            "source_url": "https://www.finextra.com/newsarticle/12345/example",
        }

        stories, decisions = consolidate_story_sources([exclusive])

        self.assertEqual(stories, [dict(exclusive, source_candidates=[{
            "name": "Finextra",
            "url": exclusive["source_url"],
            "tier": 2,
        }])])
        self.assertEqual(decisions, [])

    def test_distinct_events_about_same_company_remain_separate(self):
        product_story = {
            "title": "Bank of America launches a real-time payments API",
            "body": "Bank of America launched a new treasury API for corporate clients.",
            "source_name": "Financial Times",
            "source_url": "https://www.ft.com/content/bofa-api",
        }

        stories, _ = consolidate_story_sources([self.ft, product_story])

        self.assertEqual(len(stories), 2)

    def test_attached_source_candidates_are_ranked_with_their_own_facts(self):
        story = dict(self.banking_dive)
        story["source_candidates"] = [
            {
                "name": "Financial Times",
                "url": self.ft["source_url"],
                "title": self.ft["title"],
                "summary": self.ft["body"],
            }
        ]

        stories, _ = consolidate_story_sources([story])

        self.assertEqual(stories[0]["source_name"], "Financial Times")
        self.assertEqual(stories[0]["title"], self.ft["title"])
        self.assertIn("OFAC", stories[0]["body"])

    def test_fresh_follow_up_outranks_older_official_background(self):
        story = {
            "title": "Warren requests criminal investigation of BofA after AML resolutions",
            "body": "Warren asked DOJ on October 30 to investigate Bank of America.",
            "source_name": "FinCEN",
            "source_url": "https://www.fincen.gov/news/news-releases/bofa-penalty",
            "event_date": "2026-10-30",
            "source_published_at": "2026-10-13",
            "final_score": 27,
            "source_candidates": [
                {
                    "name": "FinCEN",
                    "url": "https://www.fincen.gov/news/news-releases/bofa-penalty",
                    "published_at": "2026-10-13",
                    "title": "FinCEN assesses penalty against Bank of America",
                    "summary": "FinCEN announced the original enforcement action.",
                },
                {
                    "name": "Banking Dive",
                    "url": "https://www.bankingdive.com/news/warren-probe-bofa/873326/",
                    "published_at": "2026-10-30",
                    "title": "Warren urges DOJ to probe BofA's AML issues",
                    "summary": "Warren asked DOJ to investigate and set a November deadline.",
                },
            ],
        }

        stories, decisions = consolidate_story_sources([story])

        self.assertEqual(len(stories), 1)
        self.assertEqual(stories[0]["source_name"], "Banking Dive")
        self.assertEqual(stories[0]["source_published_at"], "2026-10-30")
        self.assertEqual(decisions[0]["selected"]["name"], "Banking Dive")

    def test_different_dated_follow_up_is_not_same_event(self):
        original = dict(
            self.ft,
            event_date="2026-10-13",
            source_published_at="2026-10-13",
        )
        follow_up = {
            "title": "Warren asks DOJ to investigate Bank of America AML failures",
            "body": "Warren sought a criminal investigation of the BofA enforcement case.",
            "source_name": "Banking Dive",
            "source_url": "https://www.bankingdive.com/news/warren-probe-bofa/873326/",
            "event_date": "2026-10-30",
            "source_published_at": "2026-10-30",
        }

        stories, _ = consolidate_story_sources([original, follow_up])

        self.assertEqual(len(stories), 2)

    def test_release_gate_blocks_old_background_for_fresh_hook(self):
        canonical = [{
            "title": "Warren requests criminal investigation",
            "source_name": "FinCEN",
            "source_url": "https://www.fincen.gov/news/news-releases/bofa-penalty",
            "event_date": "2026-10-30",
            "source_published_at": "2026-10-13",
        }]
        published = [{
            "title": "FinCEN assesses BofA penalty",
            "body": "FinCEN announced the penalty on October 13.",
            "source": {
                "name": "FinCEN",
                "url": canonical[0]["source_url"],
            },
        }]

        errors = freshness_output_errors(published, canonical, "2026-11-02")

        self.assertTrue(errors)
        self.assertIn("predates the news hook", errors[0])

    def test_release_gate_allows_weekend_fresh_follow_up(self):
        canonical = [{
            "title": "Warren requests criminal investigation",
            "source_name": "Banking Dive",
            "source_url": "https://www.bankingdive.com/news/warren-probe-bofa/873326/",
            "event_date": "2026-10-30",
            "source_published_at": "2026-10-30",
        }]
        published = [{
            "title": canonical[0]["title"],
            "body": "Warren asked DOJ to investigate the bank.",
            "source": {
                "name": "Banking Dive",
                "url": canonical[0]["source_url"],
            },
        }]

        self.assertEqual(
            freshness_output_errors(published, canonical, "2026-11-02"),
            [],
        )

    def test_stale_candidates_are_removed_before_writer_selection(self):
        fresh = {
            "title": "Fresh payment launch",
            "source_url": "https://example.com/fresh",
            "event_date": "2026-11-29",
            "source_published_at": "2026-11-29",
        }
        stale = {
            "title": "Old payment launch",
            "source_url": "https://example.com/stale",
            "event_date": "2026-11-25",
            "source_published_at": "2026-11-25",
        }

        kept, rejected = filter_fresh_story_candidates(
            [stale, fresh], "2026-11-30", max_age_hours=96
        )

        self.assertEqual(kept, [fresh])
        self.assertEqual(rejected[0]["story"], stale)
        self.assertIn("Stale event", rejected[0]["errors"][0])

    def test_rss_filter_does_not_fall_back_to_stale_entries(self):
        stale = {"published_parsed": time.gmtime(time.time() - 72 * 60 * 60)}

        self.assertEqual(_filter_recent_entries([stale], hours=48), [])

    def test_release_gate_rejects_writer_source_substitution(self):
        canonical, _ = consolidate_story_sources([self.banking_dive, self.ft])
        final_news = [{
            "title": "BofA enforcement action",
            "body": "Summary",
            "source": {
                "name": "Banking Dive",
                "url": self.banking_dive["source_url"],
            },
        }]

        errors = validate_canonical_sources(final_news, canonical)

        self.assertEqual(len(errors), 1)
        self.assertIn("Non-canonical source", errors[0])

    def test_editor_revision_cannot_replace_canonical_source(self):
        canonical = [{
            "title": "Acima settlement",
            "source_name": "Connecticut Attorney General",
            "source_url": "https://portal.ct.gov/ag/press-releases/2026/acima-settlement",
            "event_date": "2026-11-12",
            "source_published_at": "2026-11-12",
        }]
        revised = [{
            "title": "Acima settlement",
            "body": "Acima reached a multistate settlement.",
            "source": {
                "name": "PYMNTS",
                "url": "https://www.pymnts.com/legal/2026/acima-settlement/",
            },
        }]

        errors = revision_output_errors(
            revised,
            canonical,
            candidate_stories=[],
            edition_date="2026-11-15",
        )

        self.assertTrue(any("Non-canonical source" in error for error in errors))

    def test_same_tier_material_conflict_blocks_release(self):
        reuters = dict(self.ft)
        reuters.update({
            "title": "Bank of America faces $900mn money-laundering penalty",
            "body": "The OCC imposed a $900 million penalty on Bank of America.",
            "source_name": "Reuters",
            "source_url": "https://www.reuters.com/business/finance/bofa-penalty-2026-10-13/",
        })

        _, decisions = consolidate_story_sources([self.ft, reuters])
        errors = source_conflict_errors(decisions)

        self.assertTrue(errors)
        self.assertIn("Conflicting headline amounts", errors[0])

    def test_same_tier_coarse_headline_rounding_does_not_block_release(self):
        doj_story = {
            "title": "DOJ seeks recovery of more than $1 billion following Binance theft",
            "body": "The DOJ initiated a forfeiture effort tied to the Binance theft.",
            "source_name": "PYMNTS",
            "source_url": "https://www.pymnts.com/binance-forfeiture",
            "source_candidates": [
                {
                    "name": "The Block",
                    "url": "https://www.theblock.co/binance-forfeiture",
                    "title": "DOJ seeks approximately $1.17 billion tied to Binance theft",
                    "summary": "The DOJ initiated a forfeiture effort tied to the Binance theft.",
                },
                {
                    "name": "PYMNTS",
                    "url": "https://www.pymnts.com/binance-forfeiture",
                    "title": "DOJ aims to recover $1.1 billion from Binance theft",
                    "summary": "The DOJ initiated a forfeiture effort tied to the Binance theft.",
                },
            ],
        }

        stories, decisions = consolidate_story_sources([doj_story])

        self.assertTrue(decisions)
        self.assertEqual(source_conflict_errors(decisions), [])
        self.assertNotEqual(stories[0]["title"], doj_story["title"])

    def test_same_event_different_financial_metrics_do_not_conflict(self):
        circle_results = {
            "title": "Circle reports $13.9 trillion in USDC transfers",
            "body": "Circle reported USDC transfer volume and reserve economics.",
            "source_name": "PYMNTS",
            "source_url": "https://www.pymnts.com/circle-results",
            "source_candidates": [
                {
                    "name": "PYMNTS",
                    "url": "https://www.pymnts.com/circle-results",
                    "title": "Circle reports $13.9 trillion in USDC transfers",
                    "summary": "Circle reported USDC transfer volume and reserve economics.",
                },
                {
                    "name": "The Block",
                    "url": "https://www.theblock.co/circle-results",
                    "title": "Circle reports $865 million in Q3 revenue and reserve income",
                    "summary": "Circle reported quarterly results and USDC activity.",
                },
            ],
        }

        _, decisions = consolidate_story_sources([circle_results])

        self.assertTrue(decisions)
        self.assertEqual(source_conflict_errors(decisions), [])


    def test_multi_amount_headline_does_not_conflict_with_itself(self):
        # Regression: 2026-12-15 release was blocked because "raise" (describing
        # $500m) was also attributed to $9.4bn, making the same headline from two
        # same-tier sources look like a conflict.
        title = "Monzo hits $9.4bn valuation on $500m raise"
        monzo = {
            "title": title,
            "body": "Monzo raised $500 million at a $9.4 billion valuation.",
            "source_name": "Finextra",
            "source_url": "https://www.finextra.com/newsarticle/48893/monzo",
            "source_candidates": [
                {"name": "Finextra", "url": "https://www.finextra.com/newsarticle/48893/monzo",
                 "title": title, "summary": "Monzo raised $500m at a $9.4bn valuation."},
                {"name": "PYMNTS", "url": "https://www.pymnts.com/monzo-raise",
                 "title": title, "summary": "Monzo raised $500m at a $9.4bn valuation."},
            ],
        }

        _, decisions = consolidate_story_sources([monzo])

        self.assertTrue(decisions)
        self.assertEqual(source_conflict_errors(decisions), [])

    def test_multi_amount_headline_still_blocks_real_valuation_conflict(self):
        monzo = {
            "title": "Monzo hits $9.4bn valuation on $500m raise",
            "body": "Monzo raised new funding.",
            "source_name": "Finextra",
            "source_url": "https://www.finextra.com/newsarticle/48893/monzo",
            "source_candidates": [
                {"name": "Finextra", "url": "https://www.finextra.com/newsarticle/48893/monzo",
                 "title": "Monzo hits $9.4bn valuation on $500m raise", "summary": "Monzo raised new funding."},
                {"name": "PYMNTS", "url": "https://www.pymnts.com/monzo-raise",
                 "title": "Monzo hits $7bn valuation on $500m raise", "summary": "Monzo raised new funding."},
            ],
        }

        _, decisions = consolidate_story_sources([monzo])
        errors = source_conflict_errors(decisions)

        self.assertTrue(errors)
        self.assertIn("Conflicting headline amounts", errors[0])


def _clean_candidate(company, title, body, slug):
    """A single-source story that should survive source consolidation."""
    return {
        "title": title,
        "body": body,
        "source_name": "Finextra",
        "source_url": f"https://www.finextra.com/newsarticle/{slug}",
        "final_score": 20,
        "gate": "PASS",
        "event_date": "2026-12-14",
        "source_published_at": "2026-12-14",
        "company": company,
    }


CLEAN_CANDIDATES = [
    _clean_candidate(
        "Stripe",
        "Stripe launches instant payouts for marketplaces",
        "Stripe launched instant payouts for marketplace sellers.",
        "stripe-payouts",
    ),
    _clean_candidate(
        "Adyen",
        "Adyen expands acquiring coverage in Japan",
        "Adyen expanded card acquiring coverage for merchants in Japan.",
        "adyen-japan",
    ),
    _clean_candidate(
        "Visa",
        "Visa partners with a transit agency on open-loop fares",
        "Visa partnered with a transit agency to support open-loop fares.",
        "visa-transit",
    ),
    _clean_candidate(
        "Mastercard",
        "Mastercard updates interchange compliance reporting",
        "Mastercard was told to adjust interchange compliance reporting.",
        "mastercard-compliance",
    ),
    _clean_candidate(
        "PayPal",
        "PayPal acquires a European invoicing startup",
        "PayPal acquired a European invoicing startup.",
        "paypal-invoice",
    ),
]


def _monzo_amount_conflict():
    """Same-tier reports of one funding round that disagree on the amount."""
    return [
        {
            "title": "Monzo raises $28m Series B",
            "body": "Monzo raised $28 million in a Series B funding round for its UK bank.",
            "source_name": "Financial Times",
            "source_url": "https://www.ft.com/content/monzo-series-b-28m",
            "final_score": 23,
            "gate": "PASS",
            "event_date": "2026-12-14",
            "source_published_at": "2026-12-14",
        },
        {
            "title": "Monzo raises $35m Series B",
            "body": "Monzo raised $35 million in a Series B funding round for its UK bank.",
            "source_name": "Reuters",
            "source_url": "https://www.reuters.com/business/monzo-series-b-35m",
            "final_score": 23,
            "gate": "PASS",
            "event_date": "2026-12-14",
            "source_published_at": "2026-12-14",
        },
    ]


class TestSameTierConflictDropsStory(unittest.TestCase):
    def test_conflict_with_five_clean_candidates_proceeds_and_reports_drop(self):
        stories, decisions = consolidate_story_sources(
            CLEAN_CANDIDATES + _monzo_amount_conflict()
        )

        kept, summary = apply_source_conflict_policy(stories, decisions)

        self.assertEqual(len(kept), 5)
        kept_titles = " ".join(story["title"] for story in kept)
        self.assertNotIn("Monzo", kept_titles)
        self.assertEqual(len(summary["dropped_stories"]), 1)
        dropped = summary["dropped_stories"][0]
        self.assertIn("Monzo", dropped["title"])
        self.assertIn("Conflicting headline amounts", dropped["reason"])
        self.assertIn("$28,000,000", dropped["reason"])
        self.assertIn("$35,000,000", dropped["reason"])
        report = format_run_summary(summary)
        self.assertIn("--- Run summary ---", report)
        self.assertIn(dropped["title"], report)
        self.assertIn(dropped["reason"], report)
        self.assertIn("Usable story candidates: 5", report)

    def test_conflict_leaving_fewer_than_five_still_blocks(self):
        stories, decisions = consolidate_story_sources(
            CLEAN_CANDIDATES[:4] + _monzo_amount_conflict()
        )

        with self.assertRaises(InsufficientStoryCandidates) as caught:
            apply_source_conflict_policy(stories, decisions)

        self.assertIn("fewer than five", str(caught.exception))
        self.assertNotIn(
            "Release blocked by unresolved same-tier source conflicts",
            str(caught.exception),
        )
        self.assertEqual(caught.exception.summary["usable_count"], 4)
        dropped = caught.exception.summary["dropped_stories"]
        self.assertEqual(len(dropped), 1)
        self.assertIn("Monzo", dropped[0]["title"])
        self.assertIn("$28,000,000", dropped[0]["reason"])
        self.assertIn("$35,000,000", dropped[0]["reason"])
        report = format_run_summary(caught.exception.summary, blocked=True)
        self.assertIn(dropped[0]["title"], report)
        self.assertIn(dropped[0]["reason"], report)
        self.assertIn("Release blocked: fewer than five usable story candidates remain", report)

    def test_lower_tier_amount_disagreement_stays_in_the_pool(self):
        lower_tier = {
            "title": "Bank of America fined $900mn over money laundering failures",
            "body": "The OCC fined Bank of America $900 million for money laundering failures.",
            "source_name": "Banking Dive",
            "source_url": "https://www.bankingdive.com/news/bofa-fined-900-million/832915/",
            "final_score": 21,
            "gate": "PASS",
        }
        stronger = {
            "title": "Bank of America fined $1.2bn over money laundering failures",
            "body": "The OCC fined Bank of America $1.2 billion for money laundering failures.",
            "source_name": "Financial Times",
            "source_url": "https://www.ft.com/content/bofa-money-laundering-fine-1200",
            "final_score": 24,
            "gate": "PASS",
        }
        stories, decisions = consolidate_story_sources(
            CLEAN_CANDIDATES + [lower_tier, stronger]
        )

        kept, summary = apply_source_conflict_policy(stories, decisions)

        self.assertEqual(summary["dropped_stories"], [])
        self.assertEqual(len(kept), 6)
        self.assertTrue(any("Bank of America" in story["title"] for story in kept))
        self.assertEqual(source_conflict_errors(decisions), [])

    def test_main_drops_conflicts_instead_of_aborting_the_run(self):
        source = (
            Path(__file__).resolve().parents[1] / "src" / "main.py"
        ).read_text(encoding="utf-8")
        self.assertIn("apply_source_conflict_policy", source)
        self.assertIn("_publish_run_summary", source)
        self.assertNotIn(
            "Release blocked by unresolved same-tier source conflicts",
            source,
        )


if __name__ == "__main__":
    unittest.main()
