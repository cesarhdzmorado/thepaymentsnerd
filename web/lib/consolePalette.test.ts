import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CONSOLE_PALETTE } from "./consolePalette";

const css = readFileSync(path.join(__dirname, "../app/globals.css"), "utf-8");
const block = (selector: string) => css.slice(css.indexOf(`\n${selector} {`)).split("}")[0];

describe("console palette for images", () => {
  it.each([
    ["dark", '[data-theme="dark"]'],
    ["light", '[data-theme="light"]'],
  ] as const)("matches the %s tokens in globals.css", (theme, selector) => {
    const tokens = block(selector);
    for (const [name, value] of Object.entries(CONSOLE_PALETTE[theme])) {
      const token = `--${name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
      expect(tokens).toContain(`${token}: ${value};`);
    }
  });
});
