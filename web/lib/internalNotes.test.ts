import { describe, expect, it } from "vitest";
import { sanitizeNewsletterContent, stripInternalNotes } from "./internalNotes";

const leaked = {
  dbs: [
    "Launches tokenized physical gold from one gram; details require primary-source verification.",
    "Launches tokenized physical gold from one gram.",
  ],
  dtcc: [
    "Announce planned 2027 onchain proxy voting for tokenized equities; feed-only verification.",
    "Announce planned 2027 onchain proxy voting for tokenized equities.",
  ],
  thunes: [
    "Agrees to acquire Januar for stablecoin–fiat interoperability; original announcement date requires verification.",
    "Agrees to acquire Januar for stablecoin–fiat interoperability.",
  ],
  deutsche: [
    "Received unconditional EU clearance for its planned Allfunds acquisition; completion unconfirmed.",
    "Received unconditional EU clearance for its planned Allfunds acquisition.",
  ],
  bill: [
    "WSJ reports approximately $6 billion acquisition involving TPG and Corpay; completion unverified.",
    "WSJ reports approximately $6 billion acquisition involving TPG and Corpay.",
  ],
  synctera: [
    "Raises $24.5 million for embedded-banking infrastructure; detailed financing terms remain unverified.",
    "Raises $24.5 million for embedded-banking infrastructure.",
  ],
  revolut: [
    "Receives New Zealand banking licence; operational launch scope remains unverified.",
    "Receives New Zealand banking licence.",
  ],
} as const;

const kept = [
  "Extends in-app caller verification to all 26 operating markets.",
  "Completes integration linking product-specific digital offers with verified retail purchases.",
  "Launches banking identity suite; AgentKit remains beta, while Zoom verification becomes generally available.",
  "Raises $3M for verification infrastructure",
  "Raises $35M to verify AI agents.",
  "Integrated Movitz verification-of-payee technology into Nello Pay in Finland.",
  "Merger with Veridas to expand identity verification services",
  "The ECB agreed to reuse European Payments Council standards covering QR codes and verification of payee for the digital euro. For banks and PSPs, relevant existing components include QR-code payload generation.",
];

describe("stripInternalNotes", () => {
  it("keeps the fact in each published What's Hot leak", () => {
    for (const [name, [raw, expected]] of Object.entries(leaked)) {
      const cleaned = stripInternalNotes(raw);
      expect(cleaned, name).toBe(expected);
      expect(cleaned.toLowerCase(), name).not.toContain("verif");
      expect(cleaned.toLowerCase(), name).not.toContain("unconfirm");
    }
  });

  it("leaves product verification language unchanged", () => {
    for (const text of kept) {
      expect(stripInternalNotes(text)).toBe(text);
    }
  });

  it("drops a field that is only an internal note", () => {
    expect(stripInternalNotes("The article text was not supplied for verification.")).toBe("");
    expect(stripInternalNotes("feed-only verification.")).toBe("");
  });

  it("is stable on a second pass", () => {
    const cleaned = stripInternalNotes(leaked.dbs[0]);
    expect(stripInternalNotes(cleaned)).toBe(cleaned);
  });
});

describe("sanitizeNewsletterContent", () => {
  it("cleans What's Hot, stories and curiosity without dropping the source", () => {
    const content = sanitizeNewsletterContent({
      news: [{
        title: "UK tokenization roadmap",
        body: "The UK set a mid-2028 timetable. The article text was not supplied for verification.",
      }],
      perspective: "Settlement design is the thread. Details require primary-source verification.",
      curiosity: { text: "In 1974, ACH rules began carrying remittance data. Completion unverified." },
      whats_hot: [
        { company: "DBS", description: leaked.dbs[0], source_url: "https://www.theblock.co/dbs" },
        { company: "DTCC / Broadridge", description: leaked.dtcc[0] },
        { company: "Note only", description: "feed-only verification." },
      ],
    });

    expect(content.news?.[0]?.body).toBe("The UK set a mid-2028 timetable.");
    expect(content.perspective).toBe("Settlement design is the thread.");
    expect(content.curiosity).toEqual({ text: "In 1974, ACH rules began carrying remittance data." });
    expect(content.whats_hot?.map((item) => item.description)).toEqual([leaked.dbs[1], leaked.dtcc[1]]);
    expect(content.whats_hot?.[0]).toMatchObject({ company: "DBS", source_url: "https://www.theblock.co/dbs" });
  });
});
