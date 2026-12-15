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

interface WelcomeProps {
  referralUrl?: string;
  unsubscribeUrl: string;
}

export function Welcome({ referralUrl, unsubscribeUrl }: WelcomeProps) {
  return (
    <Html lang="en">
      <Head>
        <meta name="color-scheme" content="light dark" />
        <meta name="supported-color-schemes" content="light dark" />
        <style>{emailHeadCss}</style>
      </Head>
      <Preview>Welcome to /thepaymentsnerd — your first issue arrives tomorrow</Preview>
      <Body className="bg-page" style={pageStyle}>
        <Container className="bg-page" style={frameStyle}>
          <Container className="container" style={shellStyle}>
            <EmailHeader />
            <Section className="bg-body px" style={{ ...bodyBand, padding: "30px 36px 28px 36px" }}>
              <Text className="t-head" style={{ ...textStyle, fontWeight: "bold", fontSize: "20px", marginBottom: "16px" }}>
                Welcome
              </Text>
              <Text className="t-body" style={{ ...textStyle, fontSize: "16px", lineHeight: "26px", marginBottom: "16px" }}>
                You&apos;re now subscribed to <strong>/thepaymentsnerd</strong>.
              </Text>
              <Text className="t-head" style={{ ...textStyle, fontWeight: "bold", fontSize: "16px", marginBottom: "8px" }}>
                What to expect:
              </Text>
              <Text className="t-body" style={{ ...textStyle, fontSize: "16px", lineHeight: "26px" }}>
                Weekday mornings, London time
                <br />
                5 hand-picked signals from payments and fintech
                <br />
                3-minute read, zero fluff
                <br />
                Curated daily, never generic press releases
              </Text>
              <Text className="t-body" style={{ ...textStyle, fontSize: "16px", lineHeight: "26px", marginTop: "16px" }}>
                I built this for myself — my daily filter through 50+ payments sources
                to find what actually matters. Makes me smarter every morning. Sharing
                in case it helps you too.
              </Text>
              <Text className="t-body" style={{ ...textStyle, fontSize: "16px", lineHeight: "26px", marginTop: "16px" }}>
                Your first issue arrives tomorrow morning.
                <br />
                Whitelist this email to never miss it.
                <br />
                One-click unsubscribe anytime.
              </Text>
              {referralUrl ? (
                <>
                  <Text className="t-head" style={{ ...textStyle, fontWeight: "bold", fontSize: "16px", marginTop: "22px" }}>
                    Share with your network
                  </Text>
                  <Text className="t-soft" style={{ ...textStyle, color: "#3A4A42", fontSize: "15px", lineHeight: "23px", marginTop: "8px" }}>
                    Know someone who&apos;d benefit from daily payments insights? Share your unique link:
                  </Text>
                  <Text style={{ marginTop: "10px" }}>
                    <Link href={referralUrl} className="lnk" style={linkStyle}>
                      {referralUrl}
                    </Link>
                  </Text>
                </>
              ) : null}
              <Text className="t-body" style={{ ...textStyle, fontSize: "16px", marginTop: "22px" }}>
                — César
              </Text>
              <Text className="t-muted" style={{ margin: "8px 0 0 0", fontFamily: "Arial, Helvetica, sans-serif", fontSize: "15px", color: "#55695F" }}>
                P.S. Questions? Just reply.
              </Text>
            </Section>
            <EmailFooter unsubscribeUrl={unsubscribeUrl} />
          </Container>
        </Container>
      </Body>
    </Html>
  );
}

export default Welcome;
