import * as React from "react";
import {
  C,
  EmailButton,
  EmailPad,
  SANS,
  TransactionalEmail,
  linkStyle,
} from "./chrome";

interface ConfirmSubscriptionProps {
  confirmUrl: string;
  unsubscribeUrl: string;
}

export function ConfirmSubscription({
  confirmUrl,
  unsubscribeUrl,
}: ConfirmSubscriptionProps) {
  return (
    <TransactionalEmail
      preview="Confirm your subscription to /thepaymentsnerd"
      unsubscribeUrl={unsubscribeUrl}
    >
      <EmailPad>
        <p
          className="t-body"
          style={{
            margin: "0 0 18px",
            fontFamily: SANS,
            fontSize: "16px",
            lineHeight: "26px",
            color: C.text,
          }}
        >
          Quick confirm — this makes sure nobody subscribed you by mistake.
        </p>
        <EmailButton href={confirmUrl} label="confirm subscription →" />
        <p
          className="t-muted"
          style={{
            margin: "16px 0 0",
            fontFamily: SANS,
            fontSize: "13px",
            lineHeight: "20px",
            color: C.muted,
            wordBreak: "break-all",
          }}
        >
          Or copy and paste this link:{" "}
          <a href={confirmUrl} className="lnk" style={linkStyle}>
            {confirmUrl}
          </a>
        </p>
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
          If you didn&apos;t request this, you can safely ignore this email.
        </p>
      </EmailPad>
    </TransactionalEmail>
  );
}

export default ConfirmSubscription;
