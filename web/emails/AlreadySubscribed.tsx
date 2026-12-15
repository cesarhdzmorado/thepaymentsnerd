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

interface AlreadySubscribedProps {
  referralUrl: string;
  unsubscribeUrl: string;
}

export function AlreadySubscribed({
  referralUrl,
  unsubscribeUrl,
}: AlreadySubscribedProps) {
  return (
    <Html lang="en">
      <Head>
        <meta name="color-scheme" content="light dark" />
        <meta name="supported-color-schemes" content="light dark" />
        <style>{emailHeadCss}</style>
      </Head>
      <Preview>You&apos;re already subscribed to /thepaymentsnerd</Preview>
      <Body className="bg-page" style={pageStyle}>
        <Container className="bg-page" style={frameStyle}>
          <Container className="container" style={shellStyle}>
            <EmailHeader />
            <Section className="bg-body px" style={{ ...bodyBand, padding: "30px 36px 28px 36px" }}>
              <Text className="t-body" style={{ ...textStyle, fontSize: "16px", lineHeight: "26px", marginBottom: "16px" }}>
                You&apos;re already subscribed to The Payments Nerd. No action needed.
              </Text>
              <Text className="t-body" style={{ ...textStyle, fontSize: "16px", lineHeight: "26px", marginBottom: "10px" }}>
                Share your referral link with your network:
              </Text>
              <Link href={referralUrl} className="lnk" style={linkStyle}>
                {referralUrl}
              </Link>
              <Text className="t-muted" style={{ margin: "16px 0 0 0", fontFamily: "Arial, Helvetica, sans-serif", fontSize: "13px", color: "#55695F" }}>
                If you didn&apos;t request this, you can safely ignore it.
              </Text>
            </Section>
            <EmailFooter unsubscribeUrl={unsubscribeUrl} />
          </Container>
        </Container>
      </Body>
    </Html>
  );
}

export default AlreadySubscribed;
