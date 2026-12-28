import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { promises as fs } from "fs";
import path from "path";
import { describe, expect, it, beforeAll } from "vitest";
import {
  UnsubscribeForm,
  UnsubscribeInvalid,
  UnsubscribeSuccess,
} from "@/components/unsubscribe/UnsubscribeViews";

const ROOT = path.join(__dirname, "../..");

const FORBIDDEN = [
  /slate-/,
  /rounded-lg/,
  /border-red-200/,
  /bg-red-50/,
  /text-green-600/,
  /text-green-400/,
  /#3DF28F/i,
];

describe("unsubscribe Console v2", () => {
  const files: Record<string, string> = {};

  beforeAll(async () => {
    for (const file of ["app/unsubscribe/page.tsx", "components/unsubscribe/UnsubscribeViews.tsx"]) {
      files[file] = await fs.readFile(path.join(ROOT, file), "utf-8");
    }
  });

  it("drops legacy colour classes and keeps the unsubscribe POST", () => {
    for (const file of Object.keys(files)) {
      for (const pattern of FORBIDDEN) {
        expect(files[file], `${file} still matches ${pattern}`).not.toMatch(pattern);
      }
    }
    const page = files["app/unsubscribe/page.tsx"];
    expect(page).toContain("`/api/unsubscribe?token=${encodeURIComponent(token)}`");
    expect(page).toContain('method: "POST"');
    expect(page).toContain('router.replace("/unsubscribe?confirmed=1")');
    expect(page).toContain('searchParams.get("confirmed") === "1"');
  });

  it("renders the unsubscribe form with reasons and feedback", () => {
    const html = renderToStaticMarkup(
      createElement(UnsubscribeForm, {
        loading: false,
        error: null,
        reason: "",
        feedback: "",
        onReason: () => undefined,
        onFeedback: () => undefined,
        onUnsubscribe: () => undefined,
      }),
    );
    expect(html).toContain("unsubscribe from /thepaymentsnerd?");
    expect(html).toContain("Emails are too frequent");
    expect(html).toContain("confirm unsubscribe");
    expect(html).toContain("keep subscription");
    expect(html).toContain('id="feedback"');
    expect(html).toContain("rounded-[3px]");
    expect(html).toContain("min-h-11");
    expect(html).toContain("©");
  });

  it("renders the confirmed unsubscribed state", () => {
    const html = renderToStaticMarkup(createElement(UnsubscribeSuccess));
    expect(html).toContain("been unsubscribed");
    expect(html).toContain("You will no longer receive emails from The Payments Nerd.");
    expect(html).toContain("label-mono--accent");
    expect(html).toContain("go to homepage");
  });

  it("renders the invalid unsubscribe link state", () => {
    const html = renderToStaticMarkup(createElement(UnsubscribeInvalid));
    expect(html).toContain("invalid link");
    expect(html).toContain("This unsubscribe link is invalid or has expired.");
  });

  it("renders a Console v2 error alert on the form", () => {
    const html = renderToStaticMarkup(
      createElement(UnsubscribeForm, {
        loading: false,
        error: "Failed to unsubscribe. Please try again.",
        reason: "too_frequent",
        feedback: "",
        onReason: () => undefined,
        onFeedback: () => undefined,
        onUnsubscribe: () => undefined,
      }),
    );
    expect(html).toContain("Failed to unsubscribe. Please try again.");
    expect(html).toContain("var(--error)");
    expect(html).toContain("too_frequent");
  });
});
