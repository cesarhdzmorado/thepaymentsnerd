import * as React from "react";
import {
  C,
  EmailPad,
  MONO,
  SANS,
  TransactionalEmail,
  linkStyle,
} from "./chrome";

interface WelcomeProps {
  referralUrl?: string;
  unsubscribeUrl: string;
}

export function Welcome({ referralUrl, unsubscribeUrl }: WelcomeProps) {
  return (
    <TransactionalEmail
      preview="Welcome to /thepaymentsnerd — your first issue arrives tomorrow"
      unsubscribeUrl={unsubscribeUrl}
    >
      <EmailPad>
        <h1
          className="t-head h1"
          style={{
            margin: "0 0 16px",
            fontFamily: MONO,
            fontSize: "24px",
            lineHeight: "30px",
            fontWeight: 700,
            letterSpacing: "-0.4px",
            color: C.text,
          }}
        >
          Welcome
        </h1>
        <p
          className="t-body"
          style={{
            margin: "0 0 16px",
            fontFamily: SANS,
            fontSize: "16px",
            lineHeight: "26px",
            color: C.text,
          }}
        >
          You&apos;re now subscribed to <strong>/thepaymentsnerd</strong>.
        </p>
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
          What to expect:
        </p>
        <p
          className="t-body"
          style={{
            margin: "0",
            fontFamily: SANS,
            fontSize: "16px",
            lineHeight: "26px",
            color: C.text,
          }}
        >
          Weekday mornings, London time
          <br />
          5 hand-picked signals from payments and fintech
          <br />
          3-minute read, zero fluff
          <br />
          Curated daily, never generic press releases
        </p>
        <p
          className="t-body"
          style={{
            margin: "16px 0 0",
            fontFamily: SANS,
            fontSize: "16px",
            lineHeight: "26px",
            color: C.text,
          }}
        >
          I built this for myself — my daily filter through 50+ payments sources
          to find what actually matters. Makes me smarter every morning. Sharing
          in case it helps you too.
        </p>
        <p
          className="t-body"
          style={{
            margin: "16px 0 0",
            fontFamily: SANS,
            fontSize: "16px",
            lineHeight: "26px",
            color: C.text,
          }}
        >
          Your first issue arrives tomorrow morning.
          <br />
          Whitelist this email to never miss it.
          <br />
          One-click unsubscribe anytime.
        </p>
        {referralUrl ? (
          <>
            <p
              className="t-head"
              style={{
                margin: "22px 0 0",
                fontFamily: MONO,
                fontSize: "16px",
                lineHeight: "23px",
                fontWeight: 700,
                color: C.text,
              }}
            >
              Share with your network
            </p>
            <p
              className="t-soft"
              style={{
                margin: "8px 0 0",
                fontFamily: SANS,
                fontSize: "15px",
                lineHeight: "23px",
                color: C.soft,
              }}
            >
              Know someone who&apos;d benefit from daily payments insights? Share your unique link:
            </p>
            <p style={{ margin: "10px 0 0" }}>
              <a href={referralUrl} className="lnk" style={linkStyle}>
                {referralUrl}
              </a>
            </p>
          </>
        ) : null}
        <p
          className="t-body"
          style={{
            margin: "22px 0 0",
            fontFamily: SANS,
            fontSize: "16px",
            lineHeight: "26px",
            color: C.text,
          }}
        >
          — César
        </p>
        <p
          className="t-muted"
          style={{
            margin: "8px 0 0",
            fontFamily: SANS,
            fontSize: "15px",
            lineHeight: "23px",
            color: C.muted,
          }}
        >
          P.S. Questions? Just reply.
        </p>
      </EmailPad>
    </TransactionalEmail>
  );
}

export default Welcome;
