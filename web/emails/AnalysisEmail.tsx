import * as React from "react";
import {
  Body,
  Container,
  Head,
  Heading,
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
  SITE,
  bodyBand,
  emailHeadCss,
  frameStyle,
  headStyle,
  linkStyle,
  pageStyle,
  shellStyle,
  textStyle,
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
    <Html lang="en">
      <Head>
        <meta name="color-scheme" content="light dark" />
        <meta name="supported-color-schemes" content="light dark" />
        <style>{emailHeadCss}</style>
      </Head>
      <Preview>{subtitle || title}</Preview>
      <Body className="bg-page" style={pageStyle}>
        <Container className="bg-page" style={frameStyle}>
          <Container className="container" style={shellStyle}>
            <EmailHeader meta={`analysis · ${formattedDate}`} />
            <Section className="bg-body px" style={{ ...bodyBand, padding: "30px 36px 12px 36px" }}>
              <Heading as="h1" className="h1 t-head" style={{ ...headStyle, fontSize: "25px", lineHeight: "32px" }}>
                {title}
              </Heading>
              {subtitle ? (
                <Text className="t-soft" style={{ ...textStyle, color: "#3A4A42", fontSize: "16px", lineHeight: "26px", marginTop: "10px" }}>
                  {subtitle}
                </Text>
              ) : null}
            </Section>
            <Section className="bg-body px rule" style={{ ...bodyBand, padding: "8px 36px 24px 36px", borderTop: "1px solid #CFDBD4" }}>
              <div
                className="analysis-body t-body"
                style={{ ...textStyle, fontSize: "16px", lineHeight: "26px" }}
                dangerouslySetInnerHTML={{ __html: bodyHtml }}
              />
            </Section>
            <Section className="bg-body px rule" style={{ ...bodyBand, padding: "26px 36px 32px 36px", borderTop: "1px solid #CFDBD4" }}>
              <Text className="t-head" style={{ ...headStyle, fontSize: "17px", lineHeight: "24px", paddingBottom: "8px" }}>
                Found this analysis useful?
              </Text>
              <Text className="t-soft" style={{ ...textStyle, color: "#3A4A42", fontSize: "15px", lineHeight: "23px", paddingBottom: "12px" }}>
                Share it with your payments network.
              </Text>
              <EmailButton href={referralUrl} label="share this analysis →" />
              <Text style={{ marginTop: "12px" }}>
                <Link href={referralUrl} className="lnk" style={linkStyle}>
                  {referralUrl}
                </Link>
              </Text>
            </Section>
            <EmailFooter unsubscribeUrl={unsubscribeUrl} />
          </Container>
        </Container>
      </Body>
    </Html>
  );
}

export default AnalysisEmail;
