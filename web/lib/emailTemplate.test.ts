import { describe, expect, it } from "vitest";
import { generateDailyNewsletterEmail, normalizeCuriosity } from "./emailTemplate";

const inlineCuriosity = {
  text: "In 1974, ACH rules began carrying standardized remittance information. Source: Nacha, “The ACH Network: A Brief History” — https://www.nacha.org/content/ach-network-brief-history",
};

describe("normalizeCuriosity", () => {
  it("extracts a trailing inline citation into a structured source", () => {
    expect(normalizeCuriosity(inlineCuriosity)).toEqual({
      text: "In 1974, ACH rules began carrying standardized remittance information.",
      source: {
        name: "Nacha",
        url: "https://www.nacha.org/content/ach-network-brief-history",
      },
    });
  });

  it("preserves an existing structured source", () => {
    expect(normalizeCuriosity({
      text: "A sourced fact.",
      source: { name: "Nacha", url: "www.nacha.org/history" },
    })).toEqual({
      text: "A sourced fact.",
      source: { name: "Nacha", url: "https://www.nacha.org/history" },
    });
  });
});

describe("generateDailyNewsletterEmail", () => {
  it("renders an inline curiosity citation as the standard source link", async () => {
    const html = await generateDailyNewsletterEmail({
      publicationDate: "2026-12-08",
      news: [{
        title: "Test story",
        body: "Test body.",
        source: { name: "PYMNTS", url: "https://www.pymnts.com" },
      }],
      curiosity: inlineCuriosity,
      unsubscribeUrl: "https://www.thepaymentsnerd.co/unsubscribe",
      referralCode: "test",
      layout: "classic",
    });

    expect(html).toContain("https://www.nacha.org/content/ach-network-brief-history");
    expect(html).toMatch(/→\s*(?:<!-- -->)?Nacha/);
    expect(html).not.toContain("Source: Nacha");
  });

  it("renders an inline curiosity citation as a source link in the Console layout", async () => {
    const html = await generateDailyNewsletterEmail({
      publicationDate: "2026-12-08",
      news: [{
        title: "Test story",
        body: "Test body.",
        source: { name: "PYMNTS", url: "https://www.pymnts.com" },
      }],
      curiosity: inlineCuriosity,
      unsubscribeUrl: "https://www.thepaymentsnerd.co/unsubscribe",
      referralCode: "test",
      layout: "console",
    });

    expect(html).toContain("https://www.nacha.org/content/ach-network-brief-history");
    expect(html).toMatch(/Nacha\s*(?:<!-- -->)?\s*↗/);
    expect(html).not.toContain("Source: Nacha");
  });

  it("strips leaked What's Hot verification notes before the email is rendered", async () => {
    const html = await generateDailyNewsletterEmail({
      publicationDate: "2026-12-08",
      news: [{
        title: "UK Targets Permanent Tokenization Rules",
        body: "The UK set a mid-2028 timetable. The article text was not supplied for verification.",
        source: { name: "PYMNTS", url: "https://www.pymnts.com" },
      }],
      curiosity: inlineCuriosity,
      whatsHot: [
        {
          flag: "🇸🇬",
          type: "product",
          company: "DBS",
          description: "Launches tokenized physical gold from one gram; details require primary-source verification.",
          source_url: "https://www.theblock.co/news/business/2026-12-08-dbs-tokenized-physical-gold-451224",
        },
        {
          flag: "🇺🇸",
          type: "product",
          company: "DTCC / Broadridge",
          description: "Announce planned 2027 onchain proxy voting for tokenized equities; feed-only verification.",
          source_url: "https://www.theblock.co/news/business/2026-12-07-dtcc-broadridge-onchain-proxy-voting-tokenized-equities-451118",
        },
      ],
      unsubscribeUrl: "https://www.thepaymentsnerd.co/unsubscribe",
      referralCode: "test",
    });

    expect(html).toContain("Launches tokenized physical gold from one gram.");
    expect(html).toContain("Announce planned 2027 onchain proxy voting for tokenized equities.");
    expect(html).toContain("The UK set a mid-2028 timetable.");
    expect(html).not.toContain("primary-source verification");
    expect(html).not.toContain("feed-only verification");
    expect(html).not.toContain("not supplied for verification");
  });
});

describe("generateDailyNewsletterEmail console layout", () => {
  const base = {
    publicationDate: "2026-12-15",
    perspective: "Consent and market access lead today.",
    news: [
      { title: "Lead story", body: "Lead body.", source: { name: "Banking Dive", url: "https://www.bankingdive.com/x" } },
      { title: "Second story", body: "Second body.", source: { name: "The Block", url: "https://www.theblock.co/y" } },
    ],
    curiosity: { text: "A payments fact." },
    whatsHot: [
      { flag: "🇬🇧", type: "fundraising" as const, company: "Monzo", description: "Raises $500 million at a reported $9.4 billion valuation.", source_url: "https://example.com/monzo" },
    ],
    unsubscribeUrl: "https://thepaymentsnerd.co/unsubscribe?token=t",
    referralCode: "REF",
  };

  const withLayoutEnv = async (value: string | undefined, run: () => Promise<void>) => {
    const prev = process.env.DAILY_EMAIL_LAYOUT;
    if (value === undefined) delete process.env.DAILY_EMAIL_LAYOUT;
    else process.env.DAILY_EMAIL_LAYOUT = value;
    try {
      await run();
    } finally {
      if (prev === undefined) delete process.env.DAILY_EMAIL_LAYOUT;
      else process.env.DAILY_EMAIL_LAYOUT = prev;
    }
  };

  it("uses Console v2 by default and for DAILY_EMAIL_LAYOUT=console", async () => {
    for (const value of [undefined, "console", "anything-else"]) {
      await withLayoutEnv(value, async () => {
        const html = await generateDailyNewsletterEmail(base);
        expect(html).toContain("in this issue");
        expect(html).not.toContain("c-container");
      });
    }
  });

  it("rolls back to the first Console layout with DAILY_EMAIL_LAYOUT=console-v1", async () => {
    await withLayoutEnv("console-v1", async () => {
      const html = await generateDailyNewsletterEmail(base);
      expect(html).toContain("c-container");
      expect(html).not.toContain("in this issue");
    });
  });

  it("falls back to the classic layout with DAILY_EMAIL_LAYOUT=classic", async () => {
    await withLayoutEnv("classic", async () => {
      const html = await generateDailyNewsletterEmail(base);
      expect(html).not.toContain("c-container");
      expect(html).not.toContain("in this issue");
    });
  });

  it("renders the first Console layout when selected", async () => {
    const html = await generateDailyNewsletterEmail({ ...base, layout: "console-v1" });
    expect(html).toContain("c-container");
    expect(html).toMatch(/valuation\.(<!-- -->)?\s*<a/);
  });

  it("renders a mobile-first, image-free Console v2 email", async () => {
    const html = await generateDailyNewsletterEmail({ ...base, layout: "console" });
    expect(html).toContain('name="viewport"');
    expect(html).toContain("prefers-color-scheme: dark");
    expect(html).not.toMatch(/<img/i);
    // index, anchors and stories
    expect(html).toContain('href="#s2"');
    expect(html).toContain('id="s2"');
    expect(html).toContain("Second story");
    // deals receipt: country code, shortened amount, region tally
    expect(html).toMatch(/>GB</);
    expect(html).toContain("$500m");
    expect(html).toContain("europe");
    expect(html).not.toContain("🇬🇧");
    // links
    expect(html).toContain("https://www.thepaymentsnerd.co/issues/2026-12-15");
    expect(html).toContain("https://www.thepaymentsnerd.co?ref=REF");
    expect(html).toContain("https://thepaymentsnerd.co/unsubscribe?token=t");
    expect(html).toContain("wednesday 16 dec");
    expect(html).not.toMatch(/\.…|…\./);
  });

  it("renders the fact card from a dated curiosity", async () => {
    const html = await generateDailyNewsletterEmail({
      ...base,
      layout: "console",
      curiosity: inlineCuriosity,
    });
    expect(html).toContain("1974");
    expect(html).toContain("52 years ago");
    expect(html).toContain("ACH rules began carrying standardized remittance information.");
    expect(html).toMatch(/Nacha\s*(?:<!-- -->)?\s*↗/);
  });
});
