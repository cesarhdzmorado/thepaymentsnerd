import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { promises as fs } from "fs";
import path from "path";
import { describe, expect, it, beforeAll } from "vitest";
import {
  ConfirmActivated,
  ConfirmForm,
  ConfirmInvalid,
} from "@/components/confirm/ConfirmViews";

const ROOT = path.join(__dirname, "../..");

const FORBIDDEN = [
  /slate-/,
  /rounded-lg/,
  /border-red-200/,
  /bg-red-50/,
  /text-green-600/,
  /#3DF28F/i,
];

describe("confirm Console v2", () => {
  const files: Record<string, string> = {};

  beforeAll(async () => {
    for (const file of ["app/confirm/page.tsx", "components/confirm/ConfirmViews.tsx"]) {
      files[file] = await fs.readFile(path.join(ROOT, file), "utf-8");
    }
  });

  it("drops legacy colour classes and keeps the confirm POST", () => {
    for (const file of Object.keys(files)) {
      for (const pattern of FORBIDDEN) {
        expect(files[file], `${file} still matches ${pattern}`).not.toMatch(pattern);
      }
    }
    const page = files["app/confirm/page.tsx"];
    expect(page).toContain("`/api/confirm?token=${encodeURIComponent(token)}`");
    expect(page).toContain('method: "POST"');
    expect(page).toContain('router.replace("/confirm?confirmed=1")');
    expect(page).not.toContain("/?subscribed=1");
    expect(page).toContain('searchParams.get("confirmed") === "1"');
  });

  it("renders the token confirmation state", () => {
    const html = renderToStaticMarkup(
      createElement(ConfirmForm, { loading: false, error: null, onConfirm: () => undefined }),
    );
    expect(html).toContain("confirm your subscription");
    expect(html).toContain("confirm subscription");
    expect(html).toContain("var(--text-strong)");
    expect(html).toContain("rounded-[3px]");
    expect(html).toContain("min-h-11");
    expect(html).toContain("©");
  });

  it("renders the confirmed you're-in activation state", () => {
    const html = renderToStaticMarkup(createElement(ConfirmActivated));
    expect(html).toMatch(/you(?:'|&#x27;|&apos;)re in/);
    expect(html).toContain("08:30 UTC");
    expect(html).toContain("weekday mornings");
    expect(html).toContain('href="/"');
    expect(html).toContain('href="/trends"');
    expect(html).toContain("copy link");
    expect(html).toContain("Share on X");
    expect(html).toContain("Share on LinkedIn");
    expect(html).toContain("https://www.thepaymentsnerd.co");
    expect(html).toContain("twitter.com/intent/tweet");
    expect(html).toContain("linkedin.com/sharing/share-offsite");
    expect(html).toContain("url=https%3A%2F%2Fwww.thepaymentsnerd.co");
    expect(html).toContain("min-h-11");
  });

  it("tracks share clicks from the confirm activation bar", async () => {
    const views = files["components/confirm/ConfirmViews.tsx"];
    expect(views).toContain('track("referral_share_clicked"');
    expect(views).toContain('source: CONFIRM_SHARE_SOURCE');
    expect(views).toContain('CONFIRM_SHARE_SOURCE = "confirm"');
  });

  it("renders the invalid confirmation link state", () => {
    const html = renderToStaticMarkup(createElement(ConfirmInvalid));
    expect(html).toContain("invalid link");
    expect(html).toContain("This confirmation link is invalid or has expired.");
    expect(html).toContain("go to homepage");
    expect(html).toContain("var(--surface)");
  });

  it("renders a Console v2 error alert", () => {
    const html = renderToStaticMarkup(
      createElement(ConfirmForm, {
        loading: false,
        error: "This confirmation link is invalid or has expired.",
        onConfirm: () => undefined,
      }),
    );
    expect(html).toContain("This confirmation link is invalid or has expired.");
    expect(html).toContain("var(--error)");
    expect(html).not.toContain("border-red-200");
  });
});
