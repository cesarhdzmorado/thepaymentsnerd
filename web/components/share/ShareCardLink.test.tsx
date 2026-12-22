import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CuriosityPanel, LeadPanel, StoryDrawer, StoryList } from "@/components/home/HomeSections";

const story = (title: string) => ({ title, body: "Body.", source: { name: "PYMNTS", url: "https://example.com" } });
const issueDate = "2026-12-22";
const hrefs = (html: string) => [...html.matchAll(/href="(\/share[^"]+)"/g)].map(([, href]) => href.replaceAll("&amp;", "&"));
const list = { stories: [story("Second"), story("Third")], total: 3 };
const curiosity = { text: "In 1971, banks linked their computers." };

describe("share card links", () => {
  it("opens the studio on the story or fact it sits with", () => {
    expect(hrefs(renderToStaticMarkup(createElement(LeadPanel, { story: story("Lead"), total: 3, issueDate })))).toEqual([
      "/share?kind=story&date=2026-12-22&story=1",
    ]);
    for (const List of [StoryList, StoryDrawer]) {
      expect(hrefs(renderToStaticMarkup(createElement(List, { ...list, issueDate })))).toEqual([
        "/share?kind=story&date=2026-12-22&story=2",
        "/share?kind=story&date=2026-12-22&story=3",
      ]);
    }
    expect(hrefs(renderToStaticMarkup(createElement(CuriosityPanel, { curiosity, issueDate })))).toEqual(["/share?kind=curiosity&date=2026-12-22"]);
  });

  it("stays out of the row's summary, inside its details", () => {
    const html = renderToStaticMarkup(createElement(StoryDrawer, { ...list, issueDate }));
    for (const [summary] of html.matchAll(/<summary[\s\S]*?<\/summary>/g)) expect(summary).not.toContain("<a ");
    expect(html.match(/<details[\s\S]*?<\/details>/)?.[0]).toContain("/share?");
  });

  it("is left out when the issue is not a published one", () => {
    const html = [
      renderToStaticMarkup(createElement(LeadPanel, { story: story("Lead"), total: 3 })),
      renderToStaticMarkup(createElement(StoryDrawer, list)),
      renderToStaticMarkup(createElement(StoryList, list)),
      renderToStaticMarkup(createElement(CuriosityPanel, { curiosity })),
    ].join("");
    expect(hrefs(html)).toEqual([]);
  });
});
