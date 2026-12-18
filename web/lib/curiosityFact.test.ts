import { describe, expect, it } from "vitest";
import { parseCuriosityFact } from "./curiosityFact";
import { dealAmount, dealRegions, flagToCode } from "./deals";

const NOW = new Date("2026-12-18T09:00:00Z");

describe("parseCuriosityFact", () => {
  it("handles a decade, an abbreviated country and an inline source", () => {
    const fact = parseCuriosityFact(
      "In the 1970s, U.S. banks developed positive pay to help businesses catch check fraud: companies sent their banks lists of issued checks. The idea is an early example of using payment data to verify a transaction. Source: ABA Banking Journal — https://bankingjournal.aba.com/positive-pay.",
      undefined,
      NOW,
    );
    expect(fact.year).toBe("1970s");
    expect(fact.decade).toBe(true);
    expect(fact.yearsAgo).toBe(56);
    expect(fact.country).toEqual({ code: "US", name: "united states" });
    expect(fact.hook).toBe(
      "U.S. banks developed positive pay to help businesses catch check fraud: companies sent their banks lists of issued checks.",
    );
    expect(fact.why).toBe("The idea is an early example of using payment data to verify a transaction.");
    expect(fact.citation).toEqual({
      name: "ABA Banking Journal",
      url: "https://bankingjournal.aba.com/positive-pay",
    });
  });

  it("strips the leading year and keeps the rest of the sentence", () => {
    const fact = parseCuriosityFact(
      "In 1970, Japan introduced the first widely used bank-issued cash card. That shift made card and PIN part of everyday banking.",
      { name: "Bank of Japan", url: "https://www.boj.or.jp" },
      NOW,
    );
    expect(fact.year).toBe("1970");
    expect(fact.decade).toBe(false);
    expect(fact.yearsAgo).toBe(56);
    expect(fact.country?.code).toBe("JP");
    expect(fact.hook).toBe("Japan introduced the first widely used bank-issued cash card.");
    expect(fact.citation).toEqual({ name: "Bank of Japan", url: "https://www.boj.or.jp" });
  });

  it("finds the country from an adjective", () => {
    const fact = parseCuriosityFact(
      "In 1983, French banks introduced the Carte à Mémoire, an early smart card. That offline approach inspired later chip cards.",
      undefined,
      NOW,
    );
    expect(fact.country?.code).toBe("FR");
  });

  it("keeps a year that is not at the start of the sentence", () => {
    const fact = parseCuriosityFact(
      "Electronic Benefits Transfer (EBT) began with a pilot in Reading, Pennsylvania, in 1984—not a Treasury launch in 1994. USDA administers SNAP.",
      undefined,
      NOW,
    );
    expect(fact.year).toBe("1984");
    expect(fact.hook).toContain("Electronic Benefits Transfer (EBT) began");
    expect(fact.why).toBe("USDA administers SNAP.");
  });

  it("falls back to plain text when there is no year", () => {
    const fact = parseCuriosityFact("Card networks settle in batches, not in real time.", undefined, NOW);
    expect(fact.year).toBeNull();
    expect(fact.yearsAgo).toBeNull();
    expect(fact.country).toBeNull();
    expect(fact.hook).toBe("Card networks settle in batches, not in real time.");
    expect(fact.why).toBe("");
    expect(fact.citation).toBeNull();
  });

  it("keeps text with no final full stop", () => {
    const fact = parseCuriosityFact("In 1950 the first charge card arrived", undefined, NOW);
    expect(fact.hook).toBe("The first charge card arrived");
    expect(fact.why).toBe("");
  });

  it("does not report a future year as years ago", () => {
    expect(parseCuriosityFact("By 2030, most of Europe will use instant payments.", undefined, NOW).yearsAgo).toBeNull();
  });
});

describe("deal helpers", () => {
  it("turns flags into country codes", () => {
    expect(flagToCode("🇬🇧")).toBe("GB");
    expect(flagToCode("🇺🇸")).toBe("US");
    expect(flagToCode("🇪🇺")).toBe("EU");
    expect(flagToCode("🌍")).toBe("··");
    expect(flagToCode("")).toBe("··");
  });

  it("shortens the first amount", () => {
    expect(dealAmount("Raised £38.6 million in a Series B.")).toBe("£38.6m");
    expect(dealAmount("Closed a $1.2 billion round")).toBe("$1.2bn");
    expect(dealAmount("A €20m seed round")).toBe("€20m");
    expect(dealAmount("Raised $5, more to come")).toBe("$5");
    expect(dealAmount("Launched a new card")).toBeNull();
  });

  it("lists regions once, in order", () => {
    expect(dealRegions(["🇺🇸", "🇬🇧", "🇩🇪", "🇸🇬"])).toEqual(["americas", "europe", "asia-pacific"]);
  });
});
