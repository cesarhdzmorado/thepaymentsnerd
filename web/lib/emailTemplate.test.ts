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
    });

    expect(html).toContain("https://www.nacha.org/content/ach-network-brief-history");
    expect(html).toContain("Nacha");
    expect(html).toMatch(/Nacha[\s\S]{0,80}↗/);
    expect(html).not.toContain("Source: Nacha");
    expect(html).not.toContain("#2563eb");
    expect(html).not.toContain("#60a5fa");
    expect(html).not.toContain("💡");
    expect(html).not.toContain("🔥");
    expect(html).toContain("https://www.thepaymentsnerd.co/email/wordmark-header-dark@2x.png");
  });
});

