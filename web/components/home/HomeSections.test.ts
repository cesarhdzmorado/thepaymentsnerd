import { describe, expect, it, beforeAll } from "vitest";
import { promises as fs } from "fs";
import path from "path";
import { perspectiveLead } from "../../lib/perspective";
import { formatCountdown, nextDropAfter } from "./NextDrop";

describe("HomeSections console v2 layout", () => {
  let fileContent: string;

  beforeAll(async () => {
    fileContent = await fs.readFile(path.join(__dirname, "HomeSections.tsx"), "utf-8");
  });

  it("does not use the retired gradient, fade, or hero wrappers", () => {
    expect(fileContent).not.toContain("bg-gradient-to-b");
    expect(fileContent).not.toContain("animate-fade-in-up");
    expect(fileContent).not.toContain("animationDelay");
    expect(fileContent).not.toContain("HeroAnimations");
    expect(fileContent).not.toContain("AnimateOnScroll");
  });

  it("has the console v2 sections", () => {
    for (const name of [
      "LeadPanel",
      "SubscribePanel",
      "PerspectiveNote",
      "StoryDrawer",
      "CuriosityPanel",
      "WhatsHotPanel",
      "BootSequence",
    ]) {
      expect(fileContent).toContain(`export function ${name}`);
    }
    expect(fileContent).toContain("why it still matters");
    expect(fileContent).toContain("also worth knowing");
    expect(fileContent).toContain("read more ↗");
  });

  it("sizes the fact card year from its column, not the viewport", () => {
    const panel = fileContent.slice(fileContent.indexOf("export function CuriosityPanel"));
    const card = panel.slice(0, panel.indexOf("{fact.year}\n"));
    expect(card).toContain("@container");
    expect(card).toMatch(/md:text-\[min\(\d+cqi,/);
    expect(card).not.toMatch(/text-\[[^\]]*vw/);
  });

  it("shows country codes, not flag emoji, on deal cards", () => {
    expect(fileContent).toContain("flagToCode(item.flag)");
    expect(fileContent).not.toMatch(/>\s*\{item\.flag\}\s*</);
  });
});

describe("perspectiveLead", () => {
  it("emphasises the opening clause", () => {
    expect(perspectiveLead("Today's lead on card tokenisation means issuers own the rails again.")).toEqual([
      "Today's lead on card tokenisation",
      "means issuers own the rails again.",
    ]);
  });

  it("does not cut a short or missing clause", () => {
    expect(perspectiveLead("It is a quiet day.")).toEqual(["", "It is a quiet day."]);
    expect(perspectiveLead("Nothing to cut here")).toEqual(["", "Nothing to cut here"]);
  });
});

describe("next drop countdown", () => {
  it("skips the weekend", () => {
    // Friday 18 Dec 2026, after the 08:30 drop -> Monday 21 Dec.
    expect(nextDropAfter(new Date("2026-12-18T09:00:00Z")).toISOString()).toBe("2026-12-21T08:30:00.000Z");
  });

  it("uses today before 08:30 UTC", () => {
    expect(nextDropAfter(new Date("2026-12-17T07:00:00Z")).toISOString()).toBe("2026-12-17T08:30:00.000Z");
  });

  it("formats days when over 24h away", () => {
    expect(formatCountdown(((2 * 24 + 23) * 3600 + 30 * 60) * 1000)).toBe("2d 23h 30m");
    expect(formatCountdown((3600 + 61) * 1000)).toBe("01:01:01");
  });
});
