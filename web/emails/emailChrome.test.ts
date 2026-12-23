import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { render } from "@react-email/render";
import { EmailFooter, EmailHeader } from "./chrome";
import { emailDarkModeCss } from "./darkMode";
import { ConfirmSubscription } from "./ConfirmSubscription";
import { Welcome } from "./Welcome";
import { AlreadySubscribed } from "./AlreadySubscribed";
import { AnalysisEmail } from "./AnalysisEmail";

function chromeTable(child: ReturnType<typeof createElement>) {
  return createElement("table", { role: "presentation" }, createElement("tbody", null, child));
}

describe("console email chrome", () => {
  it("dark mode uses the console palette and Outlook.com hooks", () => {
    expect(emailDarkModeCss).toContain("#101915");
    expect(emailDarkModeCss).toContain("#16221C");
    expect(emailDarkModeCss).toContain("#D6E3DB");
    expect(emailDarkModeCss).toContain("#F1F8F4");
    expect(emailDarkModeCss).toContain("#3DF28F");
    expect(emailDarkModeCss).toContain("#1E2C25");
    expect(emailDarkModeCss).toContain("#0A0F0D");
    expect(emailDarkModeCss).toContain("[data-ogsc]");
    expect(emailDarkModeCss).not.toContain("#60a5fa");
    expect(emailDarkModeCss).not.toContain("#2563eb");
  });

  it("header snapshot uses the live-text wordmark", async () => {
    const html = await render(
      chromeTable(createElement(EmailHeader, { meta: "tue 15 dec 2026 · 5 stories · sources linked" }))
    );
    expect(html).toContain("thepaymentsnerd");
    expect(html).toContain("#3DF28F");
    expect(html).toContain("#0A0F0D");
    expect(html).not.toContain("wordmark-header-dark@2x.png");
    expect(html).not.toContain("wordmark-header-light@2x.png");
    expect(html).not.toContain("border-bottom:3px solid #3DF28F");
    expect(html).toMatchSnapshot();
  });

  it("footer snapshot uses the dark band and keeps unsubscribe, view online and archive", async () => {
    const html = await render(
      chromeTable(
        createElement(EmailFooter, {
          unsubscribeUrl: "https://www.thepaymentsnerd.co/unsubscribe?token=test",
          viewUrl: "https://www.thepaymentsnerd.co/issues/2026-12-15",
          archiveUrl: "https://www.thepaymentsnerd.co/archive",
        })
      )
    );
    expect(html).toContain("unsubscribe");
    expect(html).toContain("view online");
    expect(html).toContain("archive");
    expect(html).toContain("https://www.thepaymentsnerd.co/unsubscribe?token=test");
    expect(html).toContain("#0A0F0D");
    expect(html).toContain("thepaymentsnerd");
    expect(html).toMatchSnapshot();
  });
});

describe("transactional templates", () => {
  it("confirm keeps the confirmation URL and Console v2 chrome", async () => {
    const confirmUrl = "https://www.thepaymentsnerd.co/api/confirm?token=abc";
    const html = await render(
      createElement(ConfirmSubscription, {
        confirmUrl,
        unsubscribeUrl: "https://www.thepaymentsnerd.co/unsubscribe?token=u",
      })
    );
    expect(html).toContain(confirmUrl);
    expect(html).toContain("confirm subscription");
    expect(html).toContain("#F4F7F5");
    expect(html).toContain("#0A7A47");
    expect(html).toContain("#0A0F0D");
    expect(html).toContain("thepaymentsnerd");
    expect(html).not.toContain("wordmark-header");
    expect(html).toContain("https://www.thepaymentsnerd.co/unsubscribe?token=u");
  });

  it("welcome keeps the referral URL when present", async () => {
    const referralUrl = "https://www.thepaymentsnerd.co?ref=FRIEND";
    const html = await render(
      createElement(Welcome, {
        referralUrl,
        unsubscribeUrl: "https://www.thepaymentsnerd.co/unsubscribe?token=u",
      })
    );
    expect(html).toContain(referralUrl);
    expect(html).toContain("Welcome");
    expect(html).toContain("Your first issue arrives tomorrow morning.");
    expect(html).toContain("#F4F7F5");
    expect(html).not.toContain("wordmark-header");
  });

  it("already subscribed keeps the referral URL", async () => {
    const referralUrl = "https://www.thepaymentsnerd.co?ref=FRIEND";
    const html = await render(
      createElement(AlreadySubscribed, {
        referralUrl,
        unsubscribeUrl: "https://www.thepaymentsnerd.co/unsubscribe?token=u",
      })
    );
    expect(html).toContain(referralUrl);
    expect(html).toContain("already subscribed");
    expect(html).toContain("#0A7A47");
  });

  it("analysis keeps title, body HTML, date meta and referral link", async () => {
    const html = await render(
      createElement(AnalysisEmail, {
        title: "Tokenisation after the UK timetable",
        subtitle: "What issuers should watch",
        formattedDate: "Tuesday, 15 December 2026",
        bodyHtml: "<p>Issuers still own the credential.</p>",
        unsubscribeUrl: "https://www.thepaymentsnerd.co/unsubscribe?token=u",
        referralCode: "FRIEND",
      })
    );
    expect(html).toContain("Tokenisation after the UK timetable");
    expect(html).toContain("What issuers should watch");
    expect(html).toContain("Issuers still own the credential.");
    expect(html).toContain("analysis · Tuesday, 15 December 2026");
    expect(html).toContain("https://www.thepaymentsnerd.co?ref=FRIEND");
    expect(html).toContain("share this analysis");
  });
});
