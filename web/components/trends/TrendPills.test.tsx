import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LeadPanel, StoryDrawer, StoryList } from "@/components/home/HomeSections";
import type { StoryTrend } from "@/lib/trends";

const story = (title: string) => ({ title, body: "Body.", source: { name: "PYMNTS", url: "https://example.com" } });
const BNPL: StoryTrend = { slug: "bnpl-embedded-credit", name: "BNPL & Embedded Credit", label: "BNPL" };
const EURO: StoryTrend = { slug: "digital-euro-retail-cbdc", name: "Digital Euro & Retail CBDC", label: "digital euro" };
const hrefs = (html: string) => [...html.matchAll(/href="(\/trends\/[^"]+)"/g)].map(([, href]) => href);

describe("trend pills on stories", () => {
  it("links the lead story to each of its trends", () => {
    const html = renderToStaticMarkup(createElement(LeadPanel, { story: story("Lead"), total: 1, trends: [BNPL, EURO] }));
    expect(hrefs(html)).toEqual(["/trends/bnpl-embedded-credit", "/trends/digital-euro-retail-cbdc"]);
    expect(html).toContain('aria-label="Trends in this story"');
    expect(html).toContain(">digital euro<");
  });

  it("puts each story's pills with that story, in both lists", () => {
    const props = { stories: [story("Second"), story("Third")], total: 3, trends: [[], [EURO]] };
    for (const List of [StoryList, StoryDrawer]) {
      const html = renderToStaticMarkup(createElement(List, props));
      expect(hrefs(html)).toEqual(["/trends/digital-euro-retail-cbdc"]);
      expect(html.indexOf("/trends/")).toBeGreaterThan(html.indexOf("Third"));
    }
  });

  it("keeps links out of the row's summary, which is itself a control", () => {
    const html = renderToStaticMarkup(createElement(StoryDrawer, { stories: [story("Second")], total: 2, trends: [[BNPL]] }));
    expect(html.match(/<summary[\s\S]*?<\/summary>/)?.[0]).not.toContain("<a ");
  });

  it("renders the story as before when there are no trends", () => {
    const one = { story: story("Lead"), total: 1 };
    const list = { stories: [story("Second")], total: 2 };
    for (const html of [
      renderToStaticMarkup(createElement(LeadPanel, one)),
      renderToStaticMarkup(createElement(LeadPanel, { ...one, trends: [] })),
      renderToStaticMarkup(createElement(StoryList, list)),
      renderToStaticMarkup(createElement(StoryDrawer, { ...list, trends: [] })),
    ]) {
      expect(html).toContain("PYMNTS");
      expect(html).not.toContain("Trends in this story");
    }
  });
});
