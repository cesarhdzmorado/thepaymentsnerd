import { describe, expect, it } from "vitest";
import { highlightParts, normalizeQuery, queryTerms, tokenize } from "./searchText";

const hits = (text: string, query: string) => highlightParts(text, query).filter((part) => part.hit).map((part) => part.text);

describe("search text", () => {
  it("tokenises acronyms, possessives, hyphens and accents alike", () => {
    expect(tokenize("U.S. Bank’s e-money: Pix Automático")).toBe("us bank e money pix automatico");
  });

  it("gives equivalent queries one spelling and bounds their size", () => {
    expect(normalizeQuery("  Pay-by-Bank ")).toBe(normalizeQuery("pay by bank"));
    expect(normalizeQuery("x".repeat(500))).toHaveLength(80);
    expect(queryTerms("a b c d e f g h i j a")).toHaveLength(8);
  });

  it("highlights word starts and keeps the original text", () => {
    expect(hits("Visa revisits VISA rules", "visa")).toEqual(["Visa", "VISA"]);
    expect(hits("Pix Automático grows", "automatico")).toEqual(["Automático"]);
    for (const text of ["Ação ﬁntech 🇧🇷 Pix", "plain", ""]) {
      expect(highlightParts(text, "pix fi").map((part) => part.text).join("")).toBe(text);
    }
  });

  it("does not treat the query as a pattern", () => {
    expect(hits("a.*b (c)", ".*")).toEqual([]);
    expect(highlightParts("text", "")).toEqual([{ text: "text", hit: false }]);
  });
});
