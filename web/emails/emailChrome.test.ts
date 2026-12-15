import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { render } from "@react-email/render";
import { EmailFooter, EmailHeader } from "./chrome";
import { emailDarkModeCss } from "./darkMode";

describe("console email chrome", () => {
  it("dark mode uses the console palette and Outlook.com hooks", () => {
    expect(emailDarkModeCss).toContain("#101915");
    expect(emailDarkModeCss).toContain("#D6E3DB");
    expect(emailDarkModeCss).toContain("#F1F8F4");
    expect(emailDarkModeCss).toContain("#3DF28F");
    expect(emailDarkModeCss).toContain("#1E2C25");
    expect(emailDarkModeCss).toContain("[data-ogsc]");
    expect(emailDarkModeCss).not.toContain("#60a5fa");
    expect(emailDarkModeCss).not.toContain("#2563eb");
  });

  it("header snapshot uses the hosted dark wordmark", async () => {
    const html = await render(
      createElement(EmailHeader, { meta: "tue 15 dec 2026 · 5 stories · sources linked" })
    );
    expect(html).toContain("https://www.thepaymentsnerd.co/email/wordmark-header-dark@2x.png");
    expect(html).toContain("#0A0F0D");
    expect(html).toContain("#3DF28F");
    expect(html).toMatchSnapshot();
  });

  it("footer snapshot uses the dark band and accent links", async () => {
    const html = await render(
      createElement(EmailFooter, {
        unsubscribeUrl: "https://www.thepaymentsnerd.co/unsubscribe?token=test",
        viewUrl: "https://www.thepaymentsnerd.co/issues/2026-12-15",
        archiveUrl: "https://www.thepaymentsnerd.co/archive",
      })
    );
    expect(html).toContain("unsubscribe");
    expect(html).toContain("view online");
    expect(html).toContain("archive");
    expect(html).toContain("#3DF28F");
    expect(html).toContain("#0A0F0D");
    expect(html).toMatchSnapshot();
  });
});
