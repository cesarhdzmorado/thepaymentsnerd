import { promises as fs } from "fs";
import path from "path";
import { describe, expect, it, beforeAll } from "vitest";

const ROOT = path.join(__dirname, "../..");

describe("issue end-of-issue subscribe card", () => {
  let page: string;
  let bar: string;

  beforeAll(async () => {
    page = await fs.readFile(path.join(ROOT, "app/issues/[date]/page.tsx"), "utf-8");
    bar = await fs.readFile(path.join(ROOT, "components/IssueSubscribeBar.tsx"), "utf-8");
  });

  it("places a compact subscribe card below what's hot and above tomorrow", () => {
    const hot = page.indexOf("<WhatsHotPanel");
    const end = page.indexOf('source="issue_end"');
    const tomorrow = page.indexOf("<TomorrowNote");
    expect(hot).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(hot);
    expect(tomorrow).toBeGreaterThan(end);
  });

  it("uses a distinct source and id prefix from the mid-issue bar", () => {
    expect(page).toContain('source="issue"');
    expect(page).toContain('idPrefix="issue-subscribe"');
    expect(page).toContain('source="issue_end"');
    expect(page).toContain('idPrefix="issue-end-subscribe"');
    expect(bar).toContain('variant="bar"');
    expect(bar).toContain("rounded-[3px]");
    expect(bar).toContain("var(--surface)");
  });
});
