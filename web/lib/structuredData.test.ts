import { describe, expect, it } from "vitest";
import type { Newsletter } from "@/components/home/HomeSections";
import { breadcrumbJsonLd, collectionPageJsonLd, issueArticleJsonLd, organizationJsonLd, trendCollectionJsonLd, websiteJsonLd } from "./structuredData";

const newsletter: Newsletter = {
  publication_date: "2026-10-15",
  content: {
    news: [{ title: "A payments headline", body: "A sourced summary.", source: { name: "Source", url: "https://example.com" } }],
    curiosity: { text: "Fact" },
  },
};

describe("structured data", () => {
  it("links the organisation, website, and issue graph", () => {
    expect(organizationJsonLd()["@id"]).toBe("https://www.thepaymentsnerd.co/#organization");
    expect(websiteJsonLd().publisher).toEqual({ "@id": "https://www.thepaymentsnerd.co/#organization" });
    expect(issueArticleJsonLd(newsletter)).toMatchObject({
      "@type": "Article",
      datePublished: "2026-10-15T07:00:00Z",
      mainEntityOfPage: { "@id": "https://www.thepaymentsnerd.co/issues/2026-10-15" },
      author: { "@id": "https://www.thepaymentsnerd.co/#organization" },
    });
  });

  it("builds ordered collection and breadcrumb lists", () => {
    const collection = collectionPageJsonLd("Archive", "https://www.thepaymentsnerd.co/archive", [
      { publication_date: "2026-10-15", title: "Issue title" },
    ]);
    expect(collection.mainEntity).toMatchObject({ itemListElement: [{ position: 1 }] });
    expect(breadcrumbJsonLd([{ name: "Home", url: "https://www.thepaymentsnerd.co" }])).toMatchObject({
      itemListElement: [{ position: 1, name: "Home" }],
    });
  });

  it("describes a trend dossier as a dated collection of its stories", () => {
    const url = "https://www.thepaymentsnerd.co/trends/stablecoins";
    expect(
      trendCollectionJsonLd({
        name: "Stablecoins",
        url,
        description: "Every story.",
        about: ["Stablecoins"],
        dateModified: "2026-12-22",
        items: [
          { name: "First", url: "https://www.thepaymentsnerd.co/issues/2026-12-22" },
          { name: "Second", url: "https://www.thepaymentsnerd.co/issues/2026-12-20" },
        ],
      }),
    ).toMatchObject({
      "@type": "CollectionPage",
      "@id": `${url}/#collection`,
      about: [{ "@type": "Thing", name: "Stablecoins" }],
      dateModified: "2026-12-22T07:00:00Z",
      image: `${url}/opengraph-image`,
      isPartOf: { "@id": "https://www.thepaymentsnerd.co/#website" },
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: 2,
        itemListElement: [
          { position: 1, name: "First", url: "https://www.thepaymentsnerd.co/issues/2026-12-22" },
          { position: 2, name: "Second" },
        ],
      },
    });
  });

  it("leaves out trend fields it has no value for", () => {
    const empty = trendCollectionJsonLd({ name: "T", url: "https://x.test/t", description: "D", items: [], dateModified: null });
    expect(empty).not.toHaveProperty("dateModified");
    expect(empty).not.toHaveProperty("about");
  });
});
