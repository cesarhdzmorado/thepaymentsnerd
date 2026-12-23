import * as React from "react";
import {
  C,
  EmailPad,
  SANS,
  TransactionalEmail,
  linkStyle,
} from "./chrome";

interface AlreadySubscribedProps {
  referralUrl: string;
  unsubscribeUrl: string;
}

export function AlreadySubscribed({
  referralUrl,
  unsubscribeUrl,
}: AlreadySubscribedProps) {
  return (
    <TransactionalEmail
      preview="You're already subscribed to /thepaymentsnerd"
      unsubscribeUrl={unsubscribeUrl}
    >
      <EmailPad>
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
          You&apos;re already subscribed to The Payments Nerd. No action needed.
        </p>
        <p
          className="t-body"
          style={{
            margin: "0 0 10px",
            fontFamily: SANS,
            fontSize: "16px",
            lineHeight: "26px",
            color: C.text,
          }}
        >
          Share your referral link with your network:
        </p>
        <a href={referralUrl} className="lnk" style={linkStyle}>
          {referralUrl}
        </a>
        <p
          className="t-muted"
          style={{
            margin: "16px 0 0",
            fontFamily: SANS,
            fontSize: "13px",
            lineHeight: "20px",
            color: C.muted,
          }}
        >
          If you didn&apos;t request this, you can safely ignore it.
        </p>
      </EmailPad>
    </TransactionalEmail>
  );
}

export default AlreadySubscribed;
