import { promises as fs } from "fs";
import path from "path";
import { describe, expect, it, beforeAll } from "vitest";

const ROOT = path.join(__dirname, "../..");

const ARCHIVE_FILES = [
  "app/archive/page.tsx",
  "app/archive/[year]/[month]/page.tsx",
  "components/ArchiveIssueList.tsx",
];

const FORBIDDEN = [
  /Every issue/,
  /on the record/,
  />Archive</,
  /--paper/,
  /--ink/,
  /--rule/,
  /slate-/,
  /gray-/,
  /blue-/,
  /#[0-9A-Fa-f]{3,8}/,
];

describe("archive Console v2 layout", () => {
  const files: Record<string, string> = {};

  beforeAll(async () => {
    for (const file of ARCHIVE_FILES) {
      files[file] = await fs.readFile(path.join(ROOT, file), "utf-8");
    }
  });

  it("uses Console tokens and drops the editorial archive treatment", () => {
    for (const file of ARCHIVE_FILES) {
      const content = files[file];
      for (const pattern of FORBIDDEN) {
        expect(content, `${file} still matches ${pattern}`).not.toMatch(pattern);
      }
      expect(content).toContain("var(--");
    }
    expect(files["app/archive/page.tsx"]).toContain("rounded-[3px]");
    expect(files["components/ArchiveIssueList.tsx"]).toContain("rounded-[3px]");
  });

  it("keeps the archive search palette, issue links and SEO metadata", () => {
    const index = files["app/archive/page.tsx"];
    expect(index).toContain("CommandPalette");
    expect(index).toContain("showOnTouch");
    expect(index).toContain('title: "Archive | /thepaymentsnerd"');
    expect(index).toContain('canonical: "/archive"');
    expect(index).toContain("ArchiveIssueList");
    expect(index).toContain("/archive/${item.year}/${item.month}");

    const month = files["app/archive/[year]/[month]/page.tsx"];
    expect(month).toContain("ArchiveIssueList");
    expect(month).toContain("generateMetadata");
    expect(month).toContain("Archive | /thepaymentsnerd");

    const list = files["components/ArchiveIssueList.tsx"];
    expect(list).toContain("/issues/${entry.publication_date}");
    expect(list).toContain("min-h-11");
  });
});
