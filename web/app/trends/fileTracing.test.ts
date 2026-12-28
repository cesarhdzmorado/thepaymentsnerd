import { existsSync, readFileSync } from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config";
import { ogHeadline } from "@/lib/trendOg";

// These routes read files at runtime when a cached page is refreshed. The files
// must ship with each function (see outputFileTracingIncludes in next.config.ts).
describe("trend route assets", () => {
  const web = path.join(__dirname, "..", "..");
  const includes = nextConfig.outputFileTracingIncludes ?? {};

  it("ships the trend sources with every route that loads them", () => {
    for (const file of ["../ai/config.yml", "../ai/calendar.yml"]) {
      expect(existsSync(path.join(web, file))).toBe(true);
      expect(readFileSync(path.join(web, "lib/trendSources.ts"), "utf-8")).toContain(file);
      for (const route of ["/", "/issues/*", "/trends", "/trends/*", "/trends/opengraph-image", "/trends/*/opengraph-image", "/api/search", "/api/send-daily", "/api/test-email", "/sitemap.xml"]) {
        expect(includes[route]).toContain(file);
      }
    }
  });

  it("ships the card fonts with both social images", () => {
    for (const route of ["/trends/opengraph-image", "/trends/*/opengraph-image"]) {
      expect(includes[route]).toContain("./fonts/**/*");
    }
  });
});

describe("trend social card headline", () => {
  it("steps the size down and cuts very long names at a word", () => {
    expect(ogHeadline("Digital Euro & Retail CBDC").fontSize).toBe(60);
    expect(ogHeadline("x".repeat(90)).fontSize).toBe(52);
    const long = ogHeadline("Interoperable payments infrastructure ".repeat(8));
    expect(long.fontSize).toBe(46);
    expect(long.text.length).toBeLessThanOrEqual(130);
    expect(long.text.endsWith("…")).toBe(true);
  });
});
