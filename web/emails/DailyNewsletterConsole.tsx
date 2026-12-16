import * as React from "react";
import {
  Html,
  Head,
  Preview,
  Body,
  Container,
  Section,
  Text,
  Link,
  Heading,
  Hr,
} from "@react-email/components";
import { stripInternalNotes } from "../lib/internalNotes";
import { groupWhatsHotByRegion, type WhatsHotItem } from "../lib/regions";

// Console brand daily email, built mobile-first on the single-column layout of
// DailyNewsletter.tsx. Light by default so that mail apps which force their own
// dark mode (inverting colours) produce a clean dark result; apps that honour
// prefers-color-scheme get the real Console dark palette below. No images: the
// wordmark is live text, so it never clips or goes missing when images are off.

const MONO = "'SFMono-Regular', Menlo, Consolas, 'Liberation Mono', 'Courier New', monospace";
const SANS = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

const consoleCss = `
  @media only screen and (max-width: 620px) {
    .c-body { padding: 0 !important; }
    .c-pad { padding-left: 20px !important; padding-right: 20px !important; }
    .c-hero { font-size: 24px !important; line-height: 31px !important; }
  }
  @media (prefers-color-scheme: dark) {
    body, .c-body { background-color: #0A0F0D !important; }
    .c-container { background-color: #101915 !important; }
    .c-head { color: #F1F8F4 !important; }
    .c-text { color: #D6E3DB !important; }
    .c-soft { color: #B3C4BA !important; }
    .c-muted { color: #8AA397 !important; }
    .c-accent { color: #3DF28F !important; }
    .c-rule { border-color: #1E2C25 !important; }
    .c-cursor { background-color: #3DF28F !important; }
    .c-topline { border-top-color: #3DF28F !important; }
    .c-btn { background-color: #3DF28F !important; color: #04110A !important; }
    .c-card { background-color: #16231D !important; border-color: #1E2C25 !important; }
  }
`;

interface Source {
  name: string;
  url: string;
}

interface NewsItem {
  title: string;
  body: string;
  source: Source;
}

interface Curiosity {
  text: string;
  source?: Source;  // Source is now optional for creative curiosity facts
}

interface Sponsor {
  name: string;
  url: string;
  logoUrl?: string;
}

interface DailyNewsletterConsoleProps {
  formattedDate: string;
  perspective?: string;
  news: NewsItem[];
  curiosity: Curiosity;
  whatsHot?: WhatsHotItem[];
  unsubscribeUrl: string;
  referralCode: string;
  sponsor?: Sponsor;
}

export function DailyNewsletterConsole({
  formattedDate,
  perspective,
  news,
  curiosity,
  whatsHot,
  unsubscribeUrl,
  referralCode,
  sponsor,
}: DailyNewsletterConsoleProps) {
  const cleanNews = news.map((item) => ({
    ...item,
    title: stripInternalNotes(item.title),
    body: stripInternalNotes(item.body),
  }));
  const cleanPerspective = perspective ? stripInternalNotes(perspective) : perspective;
  const cleanCuriosity = {
    ...curiosity,
    text: stripInternalNotes(curiosity.text),
  };
  const cleanWhatsHot = (whatsHot ?? [])
    .map((item) => ({ ...item, description: stripInternalNotes(item.description) }))
    .filter((item) => item.description.trim().length > 0);

  const heroStory = cleanNews[0];
  const quickHits = cleanNews.slice(1);
  const total = cleanNews.length;
  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <Html lang="en">
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="x-apple-disable-message-reformatting" />
        <meta name="color-scheme" content="light dark" />
        <meta name="supported-color-schemes" content="light dark" />
        <style>{consoleCss}</style>
      </Head>
      <Preview>{heroStory ? heroStory.title : "Five critical payments insights. Zero noise. Daily."}</Preview>
      <Body style={main} className="c-body">
        <Container style={container} className="c-container">
          {/* Header: live-text wordmark */}
          <Section style={header} className="c-pad c-topline">
            <Text style={wordmark} className="c-head">
              <span style={{ color: GREEN }} className="c-accent">/</span>thepaymentsnerd
              <span style={cursor} className="c-cursor">&nbsp;</span>
            </Text>
            <Text style={metaLine} className="c-muted">
              {formattedDate.toLowerCase()} · {total} stories · sources linked
            </Text>
          </Section>

          {sponsor && (
            <Section style={section} className="c-pad">
              <Text style={label} className="c-muted">presented by</Text>
              <Link href={sponsor.url} style={sponsorName} className="c-head">
                {sponsor.name}
              </Link>
            </Section>
          )}

          {cleanPerspective && (
            <Section style={section} className="c-pad">
              <Text style={label} className="c-muted">what matters today</Text>
              <Text style={perspectiveText} className="c-text">{cleanPerspective}</Text>
            </Section>
          )}

          {heroStory && (
            <>
              <Hr style={divider} className="c-rule" />
              <Section style={section} className="c-pad">
                <Text style={label} className="c-muted">
                  <span style={{ color: GREEN, fontWeight: 700 }} className="c-accent">01</span>
                  {` / ${pad(total)} · lead`}
                </Text>
                <Heading as="h1" style={heroTitle} className="c-head c-hero">
                  {heroStory.title}
                </Heading>
                <Text style={bodyText} className="c-text">{heroStory.body}</Text>
                <Text style={sourceLine}>
                  <Link href={heroStory.source.url} style={sourceLink} className="c-accent">
                    {heroStory.source.name} ↗
                  </Link>
                </Text>
              </Section>
            </>
          )}

          {quickHits.length > 0 && (
            <>
              <Hr style={divider} className="c-rule" />
              <Section style={sectionTight} className="c-pad">
                <Text style={label} className="c-muted">also worth knowing</Text>
              </Section>
              {quickHits.map((item, index) => (
                <Section key={index} style={quickHitSection} className="c-pad">
                  <Text style={quickNumber} className="c-accent">{pad(index + 2)}</Text>
                  <Heading as="h2" style={quickHitTitle} className="c-head">
                    {item.title}
                  </Heading>
                  <Text style={quickHitBody} className="c-soft">{item.body}</Text>
                  <Text style={sourceLine}>
                    <Link href={item.source.url} style={sourceLink} className="c-accent">
                      {item.source.name} ↗
                    </Link>
                  </Text>
                </Section>
              ))}
            </>
          )}

          <Hr style={divider} className="c-rule" />
          <Section style={section} className="c-pad">
            <Text style={label} className="c-muted">did you know</Text>
            <Text style={curiosityText} className="c-text">{cleanCuriosity.text}</Text>
            {cleanCuriosity.source && (
              <Text style={sourceLine}>
                <Link href={cleanCuriosity.source.url} style={sourceLink} className="c-accent">
                  {cleanCuriosity.source.name} ↗
                </Link>
              </Text>
            )}
          </Section>

          {cleanWhatsHot.length > 0 && (
            <>
              <Hr style={divider} className="c-rule" />
              <Section style={section} className="c-pad">
                <Text style={label} className="c-muted">what&apos;s hot · funding, m&amp;a, launches</Text>
                {groupWhatsHotByRegion(cleanWhatsHot).map((group) => (
                  <React.Fragment key={group.region}>
                    <Text style={regionHeader} className="c-head">{group.info.name}</Text>
                    {group.items.map((item, index) => (
                      <Text key={index} style={whatsHotItem} className="c-text">
                        {item.flag}{" "}
                        <span style={whatsHotCompany} className="c-head">{item.company}</span>{" "}
                        <span style={whatsHotType} className="c-muted">{item.type}</span>{" "}
                        {item.description}
                        {item.source_url && (
                          <>
                            {" "}
                            <Link href={item.source_url} style={whatsHotLink} className="c-accent">
                              read more ↗
                            </Link>
                          </>
                        )}
                      </Text>
                    ))}
                  </React.Fragment>
                ))}
              </Section>
            </>
          )}

          <Hr style={divider} className="c-rule" />
          <Section style={section} className="c-pad">
            <Text style={shareHeading} className="c-head">Know a payments nerd?</Text>
            <Text style={shareSubtext} className="c-soft">
              Share your link. Your friends get smarter, you unlock extras as they join.
            </Text>
            <table role="presentation" cellPadding="0" cellSpacing="0" border={0} style={{ margin: "4px 0 0 0" }}>
              <tbody>
                <tr>
                  <td className="c-btn" style={buttonCell}>
                    <Link href={`https://www.thepaymentsnerd.co?ref=${referralCode}`} style={buttonLink} className="c-btn">
                      share today&apos;s issue →
                    </Link>
                  </td>
                </tr>
              </tbody>
            </table>
            <Text style={shareAlt} className="c-muted">
              or post it on{" "}
              <Link href={getXShareUrl(referralCode)} style={inlineLink} className="c-accent">X</Link>
              {" · "}
              <Link href={getLinkedInShareUrl(referralCode)} style={inlineLink} className="c-accent">LinkedIn</Link>
            </Text>
          </Section>

          <Section style={footer} className="c-pad c-rule">
            <Text style={footerText} className="c-muted">
              Made for the payments community by{" "}
              <Link href="https://www.linkedin.com/in/cesarhernandezm" style={inlineLink} className="c-accent">Cesar Hernandez</Link>.
              <br />
              <Link href={unsubscribeUrl} style={footerLink} className="c-muted">unsubscribe</Link>
              {" · "}
              <Link href="https://www.thepaymentsnerd.co" style={footerLink} className="c-muted">view online</Link>
              {" · "}
              <Link
                href="mailto:cesar@thepaymentsnerd.co?subject=Sponsorship%20Inquiry%20%E2%80%94%20The%20Payments%20Nerd"
                style={footerLink}
                className="c-muted"
              >
                advertise
              </Link>
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

// Helper functions
function getXShareUrl(referralCode: string): string {
  const text = encodeURIComponent(
    "Just discovered /thepaymentsnerd - a daily AI-curated briefing on payments industry news. Worth checking out!"
  );
  const url = encodeURIComponent(`https://www.thepaymentsnerd.co?ref=${referralCode}`);
  return `https://twitter.com/intent/tweet?text=${text}&url=${url}`;
}

function getLinkedInShareUrl(referralCode: string): string {
  const url = encodeURIComponent(`https://www.thepaymentsnerd.co?ref=${referralCode}`);
  return `https://www.linkedin.com/sharing/share-offsite/?url=${url}`;
}

const GREEN = "#0A7A47";

const main = {
  backgroundColor: "#EEF2EF",
  fontFamily: SANS,
  margin: 0,
  padding: "24px 0",
  WebkitFontSmoothing: "antialiased" as const,
};

const container = {
  maxWidth: "600px",
  width: "100%",
  margin: "0 auto",
  backgroundColor: "#FFFFFF",
};

const header = {
  padding: "32px 40px 20px 40px",
  borderTop: `4px solid ${GREEN}`,
};

const wordmark = {
  margin: "0",
  fontFamily: MONO,
  fontSize: "24px",
  lineHeight: "32px",
  fontWeight: 700,
  color: "#0A0F0D",
  letterSpacing: "-0.5px",
};

const cursor = {
  display: "inline-block",
  width: "11px",
  height: "22px",
  marginLeft: "3px",
  verticalAlign: "-3px",
  backgroundColor: GREEN,
};

const metaLine = {
  margin: "6px 0 0 0",
  fontFamily: MONO,
  fontSize: "13px",
  lineHeight: "20px",
  color: "#5C7066",
};

const section = { padding: "8px 40px 28px 40px" };
const sectionTight = { padding: "8px 40px 4px 40px" };

const label = {
  margin: "16px 0 10px 0",
  fontFamily: MONO,
  fontSize: "13px",
  lineHeight: "18px",
  color: "#5C7066",
  letterSpacing: "0.2px",
};

const sponsorName = {
  fontSize: "18px",
  fontWeight: 700,
  color: "#0A0F0D",
  textDecoration: "none",
};

const perspectiveText = {
  margin: "0",
  fontSize: "18px",
  lineHeight: "1.6",
  fontWeight: 500,
  color: "#1A2620",
};

const heroTitle = {
  margin: "0 0 14px 0",
  fontSize: "26px",
  lineHeight: "1.25",
  fontWeight: 700,
  color: "#0A0F0D",
  letterSpacing: "-0.3px",
};

const bodyText = {
  margin: "0 0 14px 0",
  fontSize: "17px",
  lineHeight: "1.65",
  color: "#1A2620",
};

const sourceLine = { margin: "0", fontSize: "15px", lineHeight: "22px" };

const sourceLink = {
  fontFamily: MONO,
  fontSize: "14px",
  color: GREEN,
  textDecoration: "underline",
};

const quickHitSection = { padding: "16px 40px 20px 40px" };

const quickNumber = {
  margin: "0 0 4px 0",
  fontFamily: MONO,
  fontSize: "13px",
  lineHeight: "18px",
  fontWeight: 700,
  color: GREEN,
};

const quickHitTitle = {
  margin: "0 0 8px 0",
  fontSize: "19px",
  lineHeight: "1.35",
  fontWeight: 700,
  color: "#0A0F0D",
};

const quickHitBody = {
  margin: "0 0 10px 0",
  fontSize: "16px",
  lineHeight: "1.65",
  color: "#33433B",
};

const curiosityText = {
  margin: "0 0 12px 0",
  fontSize: "17px",
  lineHeight: "1.65",
  color: "#1A2620",
};

const regionHeader = {
  margin: "18px 0 6px 0",
  fontSize: "15px",
  lineHeight: "22px",
  fontWeight: 700,
  color: "#0A0F0D",
};

const whatsHotItem = {
  margin: "0 0 12px 0",
  fontSize: "16px",
  lineHeight: "1.6",
  color: "#1A2620",
};

const whatsHotCompany = { fontWeight: 700, color: "#0A0F0D" };

const whatsHotType = {
  fontFamily: MONO,
  fontSize: "12px",
  color: "#5C7066",
};

const whatsHotLink = {
  fontFamily: MONO,
  fontSize: "14px",
  color: GREEN,
  textDecoration: "underline",
  whiteSpace: "nowrap" as const,
};

const shareHeading = {
  margin: "16px 0 6px 0",
  fontSize: "19px",
  lineHeight: "26px",
  fontWeight: 700,
  color: "#0A0F0D",
};

const shareSubtext = {
  margin: "0 0 16px 0",
  fontSize: "16px",
  lineHeight: "1.6",
  color: "#33433B",
};

const buttonCell = {
  backgroundColor: GREEN,
  borderRadius: "4px",
};

const buttonLink = {
  display: "inline-block",
  padding: "14px 22px",
  fontFamily: MONO,
  fontSize: "15px",
  lineHeight: "18px",
  fontWeight: 700,
  color: "#FFFFFF",
  textDecoration: "none",
};

const shareAlt = {
  margin: "14px 0 0 0",
  fontSize: "14px",
  lineHeight: "20px",
  color: "#5C7066",
};

const inlineLink = { color: GREEN, textDecoration: "underline" };

const divider = {
  borderTop: "1px solid #D5DED8",
  borderBottom: "none",
  margin: "0 40px",
  width: "auto",
};

const footer = {
  padding: "20px 40px 32px 40px",
  borderTop: "1px solid #D5DED8",
};

const footerText = {
  margin: "0",
  fontSize: "13px",
  lineHeight: "22px",
  color: "#5C7066",
};

const footerLink = { color: "#5C7066", textDecoration: "underline" };
