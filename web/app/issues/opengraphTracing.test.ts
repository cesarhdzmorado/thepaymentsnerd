import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "fs";
import path from "path";

// The issue social card reads these at runtime; they must be shipped with the
// deployed function (see outputFileTracingIncludes in next.config.ts).
describe("issue social card assets", () => {
  const web = path.join(__dirname, "..", "..");
  const route = readFileSync(path.join(__dirname, "[date]", "opengraph-image.tsx"), "utf-8");
  const config = readFileSync(path.join(web, "next.config.ts"), "utf-8");

  it("reads its font and wordmark from web/fonts", () => {
    for (const file of ["fonts/JetBrainsMono-Bold.ttf", "fonts/wordmark-primary-dark.png"]) {
      expect(route).toContain(file);
      expect(existsSync(path.join(web, file))).toBe(true);
    }
  });

  it("traces web/fonts into the opengraph-image function", () => {
    expect(config).toContain("outputFileTracingIncludes");
    expect(config).toMatch(/"\/issues\/\*\/opengraph-image":\s*\["\.\/fonts\/\*\*\/\*"\]/);
  });
});
