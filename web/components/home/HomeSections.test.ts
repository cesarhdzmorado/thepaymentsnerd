import { describe, expect, it, beforeAll } from "vitest";
import { promises as fs } from "fs";
import path from "path";

describe("HomeSections console layout", () => {
  let fileContent: string;

  beforeAll(async () => {
    fileContent = await fs.readFile(
      path.join(__dirname, "HomeSections.tsx"),
      "utf-8"
    );
  });

  it("does not use the retired gradient, fade, or hero wrappers", () => {
    expect(fileContent).not.toContain("bg-gradient-to-b");
    expect(fileContent).not.toContain("animate-fade-in-up");
    expect(fileContent).not.toContain("animationDelay");
    expect(fileContent).not.toContain("HeroAnimations");
    expect(fileContent).not.toContain("AnimateOnScroll");
  });

  it("puts the lead, subscribe panel, and also-worth-knowing stories in the console pattern", () => {
    expect(fileContent).toContain("export function LeadPanel");
    expect(fileContent).toContain("export function SubscribePanel");
    expect(fileContent).toContain("export function AlsoWorthKnowing");
    expect(fileContent).toContain("read the source");
    expect(fileContent).toContain("also worth knowing");
    expect(fileContent).toContain("sm:grid sm:grid-cols-2");
    expect(fileContent).toContain("sm:hidden");
    expect(fileContent).toContain("export function PerspectiveLine");
    expect(fileContent).toContain("did you know");
    expect(fileContent).toContain("what&apos;s hot");
    expect(fileContent).toContain("grid-cols-[34px_1fr]");
    expect(fileContent).toContain("read more ↗");
  });
});
