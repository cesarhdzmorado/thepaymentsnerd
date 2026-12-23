import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ArchiveIssueList } from "./ArchiveIssueList";

const entry = {
  publication_date: "2026-12-23",
  content: {
    news: [{ title: "Circle Links Its Variational Investment", body: "Body.", source: { name: "PYMNTS", url: "https://example.com" } }],
    curiosity: { text: "A sourced fact." },
  },
};

describe("ArchiveIssueList", () => {
  it("links each issue and keeps lowercase mono dates", () => {
    const html = renderToStaticMarkup(createElement(ArchiveIssueList, { entries: [entry] }));
    expect(html).toContain('href="/issues/2026-12-23"');
    expect(html).toContain("Circle Links Its Variational Investment");
    expect(html).toContain("wed · dec");
    expect(html).toContain("lead source: PYMNTS");
    expect(html).toContain("var(--text-strong)");
    expect(html).not.toContain("WED");
  });

  it("shows an empty state when nothing is archived", () => {
    const html = renderToStaticMarkup(createElement(ArchiveIssueList, { entries: [] }));
    expect(html).toContain("no issues archived yet.");
  });
});
