import { describe, expect, it } from "vitest";
import { initialSelection, issuesFor, requestedIssueDate, selectedCard, settleSelection, type StudioIssue } from "./shareStudio";

const posts = (text: string) => ({ reply: text, post: `${text} link` });
const issue = (date: string, stories: number, fact: boolean): StudioIssue => ({
  date,
  draft: posts(`issue ${date}`),
  curiosityDraft: fact ? posts(`fact ${date}`) : null,
  stories: Array.from({ length: stories }, (_, index) => ({ story: index + 1, title: `t${index + 1}`, draft: posts(`story ${date} ${index + 1}`) })),
});
const issues = [issue("2026-12-22", 5, false), issue("2026-12-21", 3, true)];
const trends = [{ slug: "stablecoins", name: "Stablecoins", draft: posts("trend s") }, { slug: "bnpl", name: "BNPL", draft: posts("trend b") }];
const open = (params: Record<string, string | string[]>) => initialSelection(params, issues, trends);

describe("share studio selection", () => {
  it("opens on the latest issue's lead story", () => {
    expect(open({})).toEqual({ kind: "story", date: "2026-12-22", story: 1, slug: "stablecoins", format: "square", theme: "dark" });
  });

  it("opens on the card a link names", () => {
    expect(open({ kind: "story", date: "2026-12-21", story: "3", format: "portrait", theme: "light" })).toMatchObject({
      date: "2026-12-21", story: 3, format: "portrait", theme: "light",
    });
    expect(selectedCard(open({ kind: "trend", slug: "bnpl" }), issues, trends)).toEqual({ target: { kind: "trend", slug: "bnpl" }, draft: posts("trend b") });
  });

  it("falls back, value by value, when a link is wrong", () => {
    expect(open({ kind: "nope", date: "2026-13-40", story: "9", slug: "x", format: "gif", theme: ["neon"] })).toEqual(open({}));
    expect(requestedIssueDate({ date: "yesterday" })).toBeNull();
  });

  it("offers curiosity only for issues that have one", () => {
    expect(issuesFor("curiosity", issues).map(({ date }) => date)).toEqual(["2026-12-21"]);
    expect(open({ kind: "curiosity", date: "2026-12-22" }).date).toBe("2026-12-21");
  });

  it("goes back to story 1 when the next issue is shorter", () => {
    expect(settleSelection({ ...open({ story: "5" }), date: "2026-12-21" }, issues, trends).story).toBe(1);
  });

  it("has no card without a record", () => {
    for (const kind of ["story", "issue", "trend", "curiosity"]) expect(selectedCard(initialSelection({ kind }, [], []), [], [])).toBeNull();
  });
});
