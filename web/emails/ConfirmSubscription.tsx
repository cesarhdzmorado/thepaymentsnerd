import * as React from "react";
import {
  Body,
  Container,
  Head,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import {
  EmailButton,
  EmailFooter,
  EmailHeader,
  bodyBand,
  emailHeadCss,
  frameStyle,
  linkStyle,
  pageStyle,
  shellStyle,
  textStyle,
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
    <Html lang="en">
      <Head>
        <meta name="color-scheme" content="light dark" />
        <meta name="supported-color-schemes" content="light dark" />
        <style>{emailHeadCss}</style>
      </Head>
      <Preview>Confirm your subscription to /thepaymentsnerd</Preview>
      <Body className="bg-page" style={pageStyle}>
        <Container className="bg-page" style={frameStyle}>
          <Container className="container" style={shellStyle}>
            <EmailHeader />
            <Section className="bg-body px" style={{ ...bodyBand, padding: "30px 36px 28px 36px" }}>
              <Text className="t-body" style={{ ...textStyle, fontSize: "16px", lineHeight: "26px", marginBottom: "18px" }}>
                Quick confirm — this makes sure nobody subscribed you by mistake.
              </Text>
              <EmailButton href={confirmUrl} label="confirm subscription →" />
              <Text className="t-muted" style={{ margin: "16px 0 0 0", fontFamily: "Arial, Helvetica, sans-serif", fontSize: "13px", lineHeight: "20px", color: "#55695F", wordBreak: "break-all" }}>
                Or copy and paste this link:{" "}
                <Link href={confirmUrl} className="lnk" style={linkStyle}>
                  {confirmUrl}
                </Link>
              </Text>
              <Text className="t-muted" style={{ margin: "16px 0 0 0", fontFamily: "Arial, Helvetica, sans-serif", fontSize: "13px", color: "#55695F" }}>
                If you didn&apos;t request this, you can safely ignore this email.
              </Text>
            </Section>
            <EmailFooter unsubscribeUrl={unsubscribeUrl} />
          </Container>
        </Container>
      </Body>
    </Html>
  );
}

export default ConfirmSubscription;
