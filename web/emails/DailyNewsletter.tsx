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
import { stripInternalNotes } from "../lib/internalNotes";
import { groupWhatsHotByRegion, type WhatsHotItem } from "../lib/regions";
import {
  EmailButton,
  EmailFooter,
  EmailHeader,
  MONO,
  SANS,
  SITE,
  bodyBand,
  emailHeadCss,
  frameStyle,
  headStyle,
  labelStyle,
  linkStyle,
  pageStyle,
  shellStyle,
  softStyle,
  textStyle,
} from "./chrome";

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
  source?: Source;
}

interface Sponsor {
  name: string;
  url: string;
  logoUrl?: string;
}

interface DailyNewsletterProps {
  formattedDate: string;
  publicationDate?: string;
  perspective?: string;
  news: NewsItem[];
  curiosity: Curiosity;
  whatsHot?: WhatsHotItem[];
  unsubscribeUrl: string;
  referralCode: string;
  sponsor?: Sponsor;
}

export function DailyNewsletter({
  formattedDate,
  publicationDate,
  perspective,
  news,
  curiosity,
  whatsHot,
  unsubscribeUrl,
  referralCode,
  sponsor,
}: DailyNewsletterProps) {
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
  const storyCount = cleanNews.length;
  const viewUrl = publicationDate ? `${SITE}/issues/${publicationDate}` : SITE;
  const referralUrl = `${SITE}?ref=${referralCode}`;
  const preview = heroStory
    ? `${heroStory.title}${quickHits.length ? ` ${quickHits.length} more ${quickHits.length === 1 ? "story" : "stories"} inside.` : ""}`
    : "Five critical payments insights. Zero noise. Daily.";

  return (
    <Html lang="en">
      <Head>
        <meta name="color-scheme" content="light dark" />
        <meta name="supported-color-schemes" content="light dark" />
        <style>{emailHeadCss}</style>
      </Head>
      <Preview>{preview}</Preview>
      <Body className="bg-page" style={pageStyle}>
        <Container className="bg-page" style={frameStyle}>
          <Container className="container" style={shellStyle}>
            <EmailHeader
              meta={`${formattedDate} · ${storyCount} ${storyCount === 1 ? "story" : "stories"} · sources linked`}
            />

            <Section className="bg-body px" style={{ ...bodyBand, padding: "30px 36px 8px 36px" }}>
              {sponsor ? (
                <Text className="t-muted" style={{ ...labelStyle, paddingBottom: "16px" }}>
                  presented by{" "}
                  <Link href={sponsor.url} className="lnk" style={linkStyle}>
                    {sponsor.name}
                  </Link>
                </Text>
              ) : null}
              {cleanPerspective ? (
                <>
                  <Text className="t-muted" style={labelStyle}>
                    what matters today
                  </Text>
                  <Text className="t-body" style={{ ...textStyle, fontSize: "16px", lineHeight: "26px", padding: "8px 0 18px 0" }}>
                    {cleanPerspective}
                  </Text>
                </>
              ) : null}
              {heroStory ? (
                <>
                  <Text className="t-muted" style={labelStyle}>
                    story 01/{String(storyCount).padStart(2, "0")} · lead
                  </Text>
                  <Heading as="h1" className="h1 t-head" style={{ ...headStyle, fontSize: "25px", lineHeight: "32px", margin: "10px 0 14px 0" }}>
                    {heroStory.title}
                  </Heading>
                  <Text className="t-body" style={{ ...textStyle, fontSize: "16px", lineHeight: "26px" }}>
                    {heroStory.body}
                  </Text>
                  <Text style={{ ...labelStyle, fontSize: "14px", lineHeight: "20px", paddingTop: "14px" }}>
                    <Link href={heroStory.source.url} className="lnk" style={linkStyle}>
                      read the source: {heroStory.source.name} ↗
                    </Link>
                  </Text>
                </>
              ) : null}
            </Section>

            {quickHits.length > 0 ? (
              <Section className="bg-body" style={bodyBand}>
                <Text className="px t-muted rule" style={{ ...labelStyle, padding: "18px 36px 14px 36px", borderTop: "1px solid #CFDBD4" }}>
                  also worth knowing · 02–{String(storyCount).padStart(2, "0")}
                </Text>
                {quickHits.map((item, index) => (
                  <Section key={item.title} className="rule" style={{ padding: "0 36px", borderTop: "1px solid #CFDBD4" }}>
                    <table role="presentation" width="100%" cellPadding={0} cellSpacing={0} border={0}>
                      <tbody>
                        <tr>
                          <td
                            width="36"
                            valign="top"
                            className="lnk"
                            style={{
                              padding: "20px 0 0 0",
                              fontFamily: MONO,
                              fontSize: "13px",
                              lineHeight: "20px",
                              fontWeight: "bold",
                              color: "#0A7A47",
                            }}
                          >
                            {String(index + 2).padStart(2, "0")}
                          </td>
                          <td valign="top" style={{ padding: "18px 0 20px 0" }}>
                            <Text className="t-head" style={{ ...headStyle, fontSize: "17px", lineHeight: "24px" }}>
                              {item.title}
                            </Text>
                            <Text className="t-soft" style={{ ...softStyle, fontSize: "15px", lineHeight: "23px", paddingTop: "6px" }}>
                              {item.body}
                            </Text>
                            <Text style={{ ...labelStyle, paddingTop: "8px" }}>
                              <Link href={item.source.url} className="lnk" style={linkStyle}>
                                {item.source.name} ↗
                              </Link>
                            </Text>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </Section>
                ))}
              </Section>
            ) : null}

            {cleanCuriosity?.text ? (
              <Section className="bg-body px rule" style={{ ...bodyBand, padding: "22px 36px 8px 36px", borderTop: "1px solid #CFDBD4" }}>
                <Text className="t-muted" style={labelStyle}>
                  did you know
                </Text>
                <Text className="t-body" style={{ ...textStyle, fontSize: "16px", lineHeight: "26px", paddingTop: "8px" }}>
                  {cleanCuriosity.text}
                </Text>
                {cleanCuriosity.source ? (
                  <Text style={{ ...labelStyle, paddingTop: "8px" }}>
                    <Link href={cleanCuriosity.source.url} className="lnk" style={linkStyle}>
                      {cleanCuriosity.source.name} ↗
                    </Link>
                  </Text>
                ) : null}
              </Section>
            ) : null}

            {cleanWhatsHot.length > 0 ? (
              <Section className="bg-body px rule" style={{ ...bodyBand, padding: "22px 36px 8px 36px", borderTop: "1px solid #CFDBD4" }}>
                <Text className="t-muted" style={labelStyle}>
                  what&apos;s hot
                </Text>
                {groupWhatsHotByRegion(cleanWhatsHot).map((group) => (
                  <React.Fragment key={group.region}>
                    <Text className="t-head" style={{ ...headStyle, fontSize: "14px", lineHeight: "22px", paddingTop: "14px" }}>
                      {group.info.name}
                    </Text>
                    {group.items.map((item) => (
                      <Text key={`${item.company}-${item.description}`} className="t-soft" style={{ ...softStyle, fontSize: "15px", lineHeight: "23px", paddingTop: "6px" }}>
                        {item.flag} {item.company} ({item.type}) {item.description}
                        {item.source_url ? (
                          <>
                            {" "}
                            <Link href={item.source_url} className="lnk" style={linkStyle}>
                              read more ↗
                            </Link>
                          </>
                        ) : null}
                      </Text>
                    ))}
                  </React.Fragment>
                ))}
              </Section>
            ) : null}

            <Section className="bg-body px rule" style={{ ...bodyBand, padding: "26px 36px 32px 36px", borderTop: "1px solid #CFDBD4" }}>
              <Text className="t-head" style={{ ...headStyle, fontFamily: SANS, fontSize: "17px", lineHeight: "24px", paddingBottom: "12px" }}>
                Know a payments nerd?
              </Text>
              <EmailButton href={referralUrl} label="share today’s issue →" />
            </Section>

            <EmailFooter unsubscribeUrl={unsubscribeUrl} viewUrl={viewUrl} />
          </Container>
        </Container>
      </Body>
    </Html>
  );
}

export default DailyNewsletter;
