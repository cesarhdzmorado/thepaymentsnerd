import * as React from "react";
import { Body, Head, Html, Preview } from "@react-email/components";
import { emailAnalysisCss, emailDarkModeCss, emailResponsiveCss } from "./darkMode";

// Console v2 transactional chrome. Table layout with inline styles, matching
// DailyNewsletterConsoleV2: light body framed by a dark header and footer,
// live-text wordmark, system font stacks, no images.

export const SITE = "https://www.thepaymentsnerd.co";
export const MONO = "'SFMono-Regular',Menlo,Consolas,'Liberation Mono','Courier New',monospace";
export const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif";

export const C = {
  text: "#1A2620",
  soft: "#3A4A42",
  muted: "#55695F",
  rule: "#DCE5E0",
  rule2: "#AFC0B6",
  accent: "#0A7A47",
  page: "#F4F7F5",
  card: "#FFFFFF",
  dark: "#0A0F0D",
  darkText: "#F1F8F4",
  darkSoft: "#B3C4BA",
  darkMuted: "#8AA397",
  darkLink: "#D6E3DB",
  green: "#3DF28F",
};

export const emailHeadCss = `${emailResponsiveCss}\n${emailDarkModeCss}\n${emailAnalysisCss}`;

export const table = {
  role: "presentation",
  width: "100%",
  cellPadding: 0,
  cellSpacing: 0,
  border: 0,
} as const;

export const pageStyle = {
  margin: "0",
  padding: "0",
  background: C.page,
};

export const linkStyle = {
  color: C.accent,
  textDecoration: "underline",
  fontFamily: MONO,
};

export const headStyle = {
  margin: "0",
  fontFamily: MONO,
  fontWeight: 700 as const,
  color: C.text,
};

export const textStyle = {
  margin: "0",
  fontFamily: SANS,
  color: C.text,
};

export const softStyle = {
  margin: "0",
  fontFamily: SANS,
  color: C.soft,
};

export const labelStyle = {
  margin: "0",
  fontFamily: MONO,
  fontSize: "12px",
  lineHeight: "18px",
  color: C.muted,
};

export function EmailWordmark({ size = 19 }: { size?: number }) {
  const cursorH = size === 19 ? 17 : 14;
  return (
    <span
      style={{
        fontFamily: MONO,
        fontSize: `${size}px`,
        lineHeight: size === 19 ? "24px" : "20px",
        fontWeight: 700,
        color: C.darkText,
        letterSpacing: "-0.3px",
      }}
    >
      <span style={{ color: C.green }}>/</span>thepaymentsnerd
      {size === 19 ? (
        <span
          style={{
            display: "inline-block",
            width: "9px",
            height: `${cursorH}px`,
            background: C.green,
            verticalAlign: "-3px",
            marginLeft: "2px",
          }}
        >
          &nbsp;
        </span>
      ) : null}
    </span>
  );
}

export function EmailHeader({ meta }: { meta?: string }) {
  return (
    <tr>
      <td className="dark" style={{ background: C.dark, padding: "26px 32px 22px" }}>
        <table {...table}>
          <tbody>
            <tr>
              <td>
                <a href={SITE} style={{ color: C.darkText, textDecoration: "none" }}>
                  <EmailWordmark />
                </a>
              </td>
            </tr>
            {meta ? (
              <tr>
                <td
                  className="t-muted"
                  style={{
                    paddingTop: "10px",
                    fontFamily: MONO,
                    fontSize: "12px",
                    lineHeight: "18px",
                    color: C.darkMuted,
                  }}
                >
                  {meta}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </td>
    </tr>
  );
}

export function EmailFooter({
  unsubscribeUrl,
  viewUrl = SITE,
  archiveUrl = `${SITE}/archive`,
}: {
  unsubscribeUrl: string;
  viewUrl?: string;
  archiveUrl?: string;
}) {
  const footerLink = {
    color: C.darkLink,
    textDecoration: "underline",
  };
  return (
    <tr>
      <td className="dark" style={{ background: C.dark, padding: "26px 32px 30px" }}>
        <div
          style={{
            fontFamily: MONO,
            fontSize: "15px",
            lineHeight: "20px",
            fontWeight: 700,
            color: C.darkText,
          }}
        >
          <span style={{ color: C.green }}>/</span>thepaymentsnerd
        </div>
        <div
          style={{
            marginTop: "8px",
            fontFamily: SANS,
            fontSize: "13px",
            lineHeight: "20px",
            color: C.darkSoft,
          }}
        >
          Five critical payments insights. Zero noise. Daily. Made for the payments community by{" "}
          <a
            href="https://www.linkedin.com/in/cesarhernandezm"
            style={{ color: C.darkLink, textDecoration: "underline" }}
          >
            Cesar Hernandez
          </a>
          .
        </div>
        <div
          style={{
            marginTop: "16px",
            fontFamily: MONO,
            fontSize: "12px",
            lineHeight: "22px",
            color: C.darkMuted,
          }}
        >
          <a href={unsubscribeUrl} className="lnk" style={footerLink}>
            unsubscribe
          </a>
          {"  ·  "}
          <a href={viewUrl} className="lnk" style={footerLink}>
            view online
          </a>
          {"  ·  "}
          <a href={archiveUrl} className="lnk" style={footerLink}>
            archive
          </a>
        </div>
        <div
          style={{
            marginTop: "14px",
            fontFamily: SANS,
            fontSize: "12px",
            lineHeight: "18px",
            color: "#7C968A",
          }}
        >
          You&apos;re getting this because you subscribed to /thepaymentsnerd.
        </div>
      </td>
    </tr>
  );
}

export function EmailButton({ href, label }: { href: string; label: string }) {
  return (
    <table role="presentation" cellPadding={0} cellSpacing={0} border={0}>
      <tbody>
        <tr>
          <td
            className="btn"
            style={{ background: C.accent, borderRadius: "3px" }}
            {...({ bgcolor: C.accent } as React.TdHTMLAttributes<HTMLTableDataCellElement>)}
          >
            <a
              className="btn-a"
              href={href}
              style={{
                display: "inline-block",
                padding: "13px 22px",
                fontFamily: MONO,
                fontSize: "14px",
                lineHeight: "16px",
                fontWeight: 700,
                color: "#FFFFFF",
                textDecoration: "none",
              }}
            >
              {label}
            </a>
          </td>
        </tr>
      </tbody>
    </table>
  );
}

export function EmailPad({
  children,
  padding = "28px 32px",
}: {
  children: React.ReactNode;
  padding?: string;
}) {
  return (
    <tr>
      <td className="pad" style={{ padding }}>
        {children}
      </td>
    </tr>
  );
}

export function TransactionalEmail({
  preview,
  unsubscribeUrl,
  viewUrl,
  archiveUrl,
  headerMeta,
  children,
}: {
  preview: string;
  unsubscribeUrl: string;
  viewUrl?: string;
  archiveUrl?: string;
  headerMeta?: string;
  children: React.ReactNode;
}) {
  return (
    <Html lang="en">
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="x-apple-disable-message-reformatting" />
        <meta name="color-scheme" content="light dark" />
        <meta name="supported-color-schemes" content="light dark" />
        <style>{emailHeadCss}</style>
      </Head>
      <Preview>{preview}</Preview>
      <Body className="page" style={pageStyle}>
        <table {...table} className="page" style={{ background: C.page }}>
          <tbody>
            <tr>
              <td align="center" className="shell-cell" style={{ padding: "24px 0" }}>
                <table
                  {...table}
                  className="shell"
                  style={{ maxWidth: "600px", background: C.card, border: `1px solid ${C.rule}` }}
                >
                  <tbody>
                    <EmailHeader meta={headerMeta} />
                    {children}
                    <EmailFooter unsubscribeUrl={unsubscribeUrl} viewUrl={viewUrl} archiveUrl={archiveUrl} />
                  </tbody>
                </table>
              </td>
            </tr>
          </tbody>
        </table>
      </Body>
    </Html>
  );
}
