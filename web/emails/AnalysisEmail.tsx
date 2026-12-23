import * as React from "react";
import {
  C,
  EmailButton,
  EmailPad,
  MONO,
  SANS,
  SITE,
  TransactionalEmail,
  linkStyle,
} from "./chrome";

interface AnalysisEmailProps {
  title: string;
  subtitle?: string;
  formattedDate: string;
  bodyHtml: string;
  unsubscribeUrl: string;
  referralCode: string;
}

export function AnalysisEmail({
  title,
  subtitle,
  formattedDate,
  bodyHtml,
  unsubscribeUrl,
  referralCode,
}: AnalysisEmailProps) {
  const referralUrl = `${SITE}?ref=${referralCode}`;

  return (
    <TransactionalEmail
      preview={subtitle || title}
      unsubscribeUrl={unsubscribeUrl}
      headerMeta={`analysis · ${formattedDate}`}
    >
      <EmailPad padding="28px 32px 12px">
        <h1
          className="h1 t-head"
          style={{
            margin: "0",
            fontFamily: MONO,
            fontSize: "24px",
            lineHeight: "30px",
            fontWeight: 700,
            letterSpacing: "-0.4px",
            color: C.text,
          }}
        >
          {title}
        </h1>
        {subtitle ? (
          <p
            className="t-soft"
            style={{
              margin: "10px 0 0",
              fontFamily: SANS,
              fontSize: "16px",
              lineHeight: "26px",
              color: C.soft,
            }}
          >
            {subtitle}
          </p>
        ) : null}
      </EmailPad>
      <tr>
        <td
          className="pad t-rule"
          style={{ padding: "8px 32px 24px", borderTop: `1px solid ${C.rule}` }}
        >
          <div
            className="analysis-body t-body"
            style={{
              margin: "0",
              fontFamily: SANS,
              fontSize: "16px",
              lineHeight: "26px",
              color: C.text,
            }}
            dangerouslySetInnerHTML={{ __html: bodyHtml }}
          />
        </td>
      </tr>
      <tr>
        <td
          className="pad t-rule"
          style={{ padding: "26px 32px 32px", borderTop: `1px solid ${C.rule}` }}
        >
          <p
            className="t-head"
            style={{
              margin: "0 0 8px",
              fontFamily: MONO,
              fontSize: "16px",
              lineHeight: "23px",
              fontWeight: 700,
              color: C.text,
            }}
          >
            Found this analysis useful?
          </p>
          <p
            className="t-soft"
            style={{
              margin: "0 0 12px",
              fontFamily: SANS,
              fontSize: "15px",
              lineHeight: "23px",
              color: C.soft,
            }}
          >
            Share it with your payments network.
          </p>
          <EmailButton href={referralUrl} label="share this analysis →" />
          <p style={{ margin: "12px 0 0" }}>
            <a href={referralUrl} className="lnk" style={linkStyle}>
              {referralUrl}
            </a>
          </p>
        </td>
      </tr>
    </TransactionalEmail>
  );
}

export default AnalysisEmail;
