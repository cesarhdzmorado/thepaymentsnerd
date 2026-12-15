import * as React from "react";
import { Img, Link, Section, Text } from "@react-email/components";
import { emailDarkModeCss, emailResponsiveCss } from "./darkMode";

export const SITE = "https://www.thepaymentsnerd.co";
export const WORDMARK_DARK = `${SITE}/email/wordmark-header-dark@2x.png`;
export const WORDMARK_LIGHT = `${SITE}/email/wordmark-header-light@2x.png`;
export const MONO = "'SFMono-Regular', Menlo, Consolas, 'Courier New', monospace";
export const SANS = "Arial, Helvetica, sans-serif";

export const emailHeadCss = `${emailResponsiveCss}\n${emailDarkModeCss}`;

export const pageStyle = {
  margin: "0",
  padding: "0",
};

export const frameStyle = {
  width: "100%",
  maxWidth: "none",
  backgroundColor: "#E6ECE8",
  padding: "28px 12px",
};

export const shellStyle = {
  width: "600px",
  maxWidth: "600px",
  margin: "0 auto",
};

export const bodyBand = {
  backgroundColor: "#F7FAF8",
};

export const linkStyle = {
  color: "#0A7A47",
  textDecoration: "underline",
  fontFamily: MONO,
};

export const headStyle = {
  margin: "0",
  fontFamily: SANS,
  fontWeight: "bold" as const,
  color: "#0A0F0D",
};

export const textStyle = {
  margin: "0",
  fontFamily: SANS,
  color: "#1A2620",
};

export const softStyle = {
  margin: "0",
  fontFamily: SANS,
  color: "#3A4A42",
};

export const labelStyle = {
  margin: "0",
  fontFamily: MONO,
  fontSize: "12px",
  lineHeight: "18px",
  color: "#55695F",
};

export function EmailHeader({ meta }: { meta?: string }) {
  return (
    <Section
      className="px"
      style={{
        backgroundColor: "#0A0F0D",
        padding: "30px 36px 22px 36px",
        borderBottom: "3px solid #3DF28F",
      }}
    >
      <Link href={SITE} style={{ color: "#F1F8F4", textDecoration: "none" }}>
        <Img
          className="hdr-img"
          src={WORDMARK_DARK}
          width="260"
          alt="/thepaymentsnerd"
          style={{
            display: "block",
            border: "0",
            width: "260px",
            height: "auto",
            fontFamily: MONO,
            fontSize: "24px",
            lineHeight: "30px",
            fontWeight: "bold",
            color: "#D6E3DB",
          }}
        />
      </Link>
      {meta ? (
        <Text
          className="t-muted"
          style={{
            margin: "0",
            paddingTop: "10px",
            fontFamily: MONO,
            fontSize: "13px",
            lineHeight: "18px",
            color: "#7C968A",
          }}
        >
          {meta}
        </Text>
      ) : null}
    </Section>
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
    color: "#3DF28F",
    textDecoration: "underline",
    fontFamily: MONO,
  };
  return (
    <Section
      className="px rule"
      style={{
        backgroundColor: "#0A0F0D",
        padding: "24px 36px",
        borderTop: "1px solid #1E2C25",
      }}
    >
      <Text
        className="t-muted"
        style={{
          margin: "0",
          fontFamily: MONO,
          fontSize: "12px",
          lineHeight: "20px",
          color: "#7C968A",
        }}
      >
        You&apos;re getting this because you subscribed to /thepaymentsnerd.
        <br />
        <Link href={unsubscribeUrl} className="lnk" style={footerLink}>
          unsubscribe
        </Link>
        {" · "}
        <Link href={viewUrl} className="lnk" style={footerLink}>
          view online
        </Link>
        {" · "}
        <Link href={archiveUrl} className="lnk" style={footerLink}>
          archive
        </Link>
      </Text>
    </Section>
  );
}

export function EmailButton({ href, label }: { href: string; label: string }) {
  return (
    <table role="presentation" cellPadding={0} cellSpacing={0} border={0}>
      <tbody>
        <tr>
          <td
            className="btn-cell"
            style={{ backgroundColor: "#0A7A47", borderRadius: "3px" }}
            {...({ bgcolor: "#0A7A47" } as React.TdHTMLAttributes<HTMLTableDataCellElement>)}
          >
            <a
              className="btn-a"
              href={href}
              style={{
                display: "inline-block",
                padding: "14px 22px",
                fontFamily: MONO,
                fontSize: "14px",
                lineHeight: "16px",
                fontWeight: "bold",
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
