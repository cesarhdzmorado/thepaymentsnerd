import * as React from "react";
import { Html, Head, Preview, Body } from "@react-email/components";
import { parseCuriosityFact } from "../lib/curiosityFact";
import { dealAmount, dealRegions, flagToCode } from "../lib/deals";
import { stripInternalNotes } from "../lib/internalNotes";
import type { WhatsHotItem } from "../lib/regions";
import { trendUrl } from "../lib/seo";
import { milestoneDateLabel, type ComingUpMilestone, type StoryTrend } from "../lib/trends";

// Console v2 daily email. Table layout with inline styles so it holds up in
// Gmail and Outlook; a dark header and footer frame a light body that switches
// to the Console dark palette where the mail app honours prefers-color-scheme.
// The pulsing dots animate in Apple Mail only and sit still everywhere else.
// No images: the wordmark is live text.

const MONO = "'SFMono-Regular',Menlo,Consolas,'Liberation Mono','Courier New',monospace";
const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif";

const C = {
  text: "#1A2620",
  soft: "#3A4A42",
  muted: "#55695F",
  rule: "#DCE5E0",
  rule2: "#AFC0B6",
  accent: "#0A7A47",
  page: "#F4F7F5",
  card: "#FFFFFF",
  dark: "#0A0F0D",
  darkText: "#F1F8F4",
  darkSoft: "#B3C4BA",
  darkMuted: "#8AA397",
  darkLink: "#D6E3DB",
  green: "#3DF28F",
};

const SITE = "https://www.thepaymentsnerd.co";

const css = `
  @keyframes tpnping { 0% { box-shadow: 0 0 0 0 rgba(61,242,143,.7); } 70% { box-shadow: 0 0 0 7px rgba(61,242,143,0); } 100% { box-shadow: 0 0 0 0 rgba(61,242,143,0); } }
  .ping { animation: tpnping 2s ease-out infinite; }
  @media only screen and (max-width: 620px) {
    .pad, .dark { padding-left: 20px !important; padding-right: 20px !important; }
    .stack { display: block !important; width: 100% !important; box-sizing: border-box; }
    .stack-2 { padding-top: 0 !important; padding-left: 22px !important; }
    .h-lead { font-size: 21px !important; line-height: 27px !important; }
    .yr { font-size: 40px !important; line-height: 44px !important; }
    .shell-cell { padding: 0 !important; }
  }
  @media (prefers-color-scheme: dark) {
    body, .page { background: #0A0F0D !important; }
    .shell { background: #101915 !important; border-color: #1E2C25 !important; }
    .t-head { color: #F1F8F4 !important; }
    .t-soft { color: #B3C4BA !important; }
    .t-muted { color: #8AA397 !important; }
    .t-acc { color: #3DF28F !important; }
    .t-rule { border-color: #1E2C25 !important; }
    .b-acc { background: #3DF28F !important; }
    .card { background: #16221C !important; border-color: #2C4237 !important; }
    .cc { background: #D6E3DB !important; color: #0A0F0D !important; }
    .btn { background: #3DF28F !important; }
    .btn-a { color: #04110A !important; }
    .pill { border-color: #2C4237 !important; }
    .pill-a { color: #8AA397 !important; }
  }
  [data-ogsc] .t-head { color: #F1F8F4 !important; }
  [data-ogsc] .t-soft { color: #B3C4BA !important; }
  [data-ogsc] .t-acc { color: #3DF28F !important; }
  [data-ogsc] .pill { border-color: #2C4237 !important; }
  [data-ogsc] .pill-a { color: #8AA397 !important; }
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
  source?: Source;
}

interface Sponsor {
  name: string;
  url: string;
  logoUrl?: string;
}

export interface DailyNewsletterConsoleV2Props {
  publicationDate: string;
  formattedDate: string;
  perspective?: string;
  news: NewsItem[];
  curiosity: Curiosity;
  whatsHot?: WhatsHotItem[];
  unsubscribeUrl: string;
  referralCode: string;
  sponsor?: Sponsor;
  storyTrends?: StoryTrend[][];
  comingUp?: ComingUpMilestone[];
}

const table = {
  role: "presentation",
  width: "100%",
  cellPadding: 0,
  cellSpacing: 0,
  border: 0,
} as const;

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function issueDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`);
}

function shortDate(iso: string) {
  return issueDate(iso)
    .toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })
    .replace(/,/g, "")
    .toLowerCase();
}

export function nextIssueLabel(iso: string) {
  const d = issueDate(iso);
  do {
    d.setUTCDate(d.getUTCDate() + 1);
  } while (d.getUTCDay() === 0 || d.getUTCDay() === 6);
  return d
    .toLocaleDateString("en-GB", { weekday: "long", day: "2-digit", month: "short", timeZone: "UTC" })
    .replace(/,/g, "")
    .toLowerCase();
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <span className="t-muted" style={{ fontFamily: MONO, fontSize: "12px", lineHeight: "18px", color: C.muted }}>
      {children}
    </span>
  );
}

function Acc({ children }: { children: React.ReactNode }) {
  return (
    <span className="t-acc" style={{ color: C.accent }}>
      {children}
    </span>
  );
}

function Rule({ dashed = false }: { dashed?: boolean }) {
  return (
    <tr>
      <td className="pad" style={{ padding: "0 32px" }}>
        <div
          className="t-rule"
          style={{
            borderTop: `1px ${dashed ? "dashed" : "solid"} ${dashed ? C.rule2 : C.rule}`,
            height: "1px",
            lineHeight: "1px",
            fontSize: "1px",
          }}
        >
          &nbsp;
        </div>
      </td>
    </tr>
  );
}

function Ping({ color = C.green }: { color?: string }) {
  return (
    <span
      className="ping"
      style={{
        display: "inline-block",
        width: "7px",
        height: "7px",
        borderRadius: "7px",
        background: color,
        verticalAlign: "1px",
        marginRight: "8px",
      }}
    />
  );
}

function TrendPills({ trends }: { trends?: StoryTrend[] }) {
  if (!trends?.length) return null;
  return (
    <p style={{ margin: "12px 0 0", lineHeight: "22px" }}>
      {trends.map(({ slug, name, label }) => (
        <span
          key={slug}
          className="pill"
          style={{
            display: "inline-block",
            margin: "0 6px 6px 0",
            border: `1px solid ${C.rule2}`,
            borderRadius: "3px",
            padding: "2px 7px",
          }}
        >
          <a
            href={trendUrl(slug)}
            title={name}
            className="pill-a"
            style={{
              fontFamily: MONO,
              fontSize: "12px",
              lineHeight: "16px",
              color: C.muted,
              textDecoration: "none",
            }}
          >
            {label}
          </a>
        </span>
      ))}
    </p>
  );
}

function ComingUpRail({ items }: { items: ComingUpMilestone[] }) {
  if (!items.length) return null;
  return (
    <tr>
      <td className="pad" style={{ padding: "6px 32px 28px" }}>
        <Label>coming up</Label>
        <table
          {...table}
          className="card"
          style={{
            marginTop: "10px",
            background: C.page,
            border: `1px solid ${C.rule}`,
            borderRadius: "3px",
          }}
        >
          <tbody>
            {items.map((item, index) => {
              const href = item.slug ? trendUrl(item.slug) : undefined;
              const eventStyle = {
                fontFamily: SANS,
                fontSize: "14px",
                lineHeight: "20px",
                color: href ? C.accent : C.soft,
                textDecoration: href ? ("underline" as const) : ("none" as const),
              };
              return (
                <tr key={`${item.date}-${item.event}`}>
                  <td
                    className="t-rule"
                    style={{
                      padding: "10px 14px",
                      borderTop: index === 0 ? undefined : `1px solid ${C.rule}`,
                    }}
                  >
                    <table {...table}>
                      <tbody>
                        <tr>
                          <td
                            width="92"
                            valign="top"
                            className="t-muted"
                            style={{
                              fontFamily: MONO,
                              fontSize: "12px",
                              lineHeight: "20px",
                              color: C.muted,
                              whiteSpace: "nowrap",
                              paddingRight: "10px",
                            }}
                          >
                            {milestoneDateLabel(item)}
                          </td>
                          <td valign="top" className={href ? "t-acc" : "t-soft"} style={eventStyle}>
                            {href ? (
                              <a href={href} className="t-acc" style={eventStyle}>
                                {item.event}
                              </a>
                            ) : (
                              item.event
                            )}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </td>
    </tr>
  );
}

function CountryChip({ code }: { code: string }) {
  return (
    <span
      className="cc"
      style={{
        fontFamily: MONO,
        fontSize: "11px",
        fontWeight: 700,
        color: "#FFFFFF",
        background: C.text,
        padding: "1px 5px",
        borderRadius: "2px",
      }}
    >
      {code}
    </span>
  );
}

const link = (color = C.accent) => ({
  fontFamily: MONO,
  fontSize: "13px",
  lineHeight: "18px",
  color,
  textDecoration: "underline",
});

export function DailyNewsletterConsoleV2({
  publicationDate,
  formattedDate,
  perspective,
  news,
  curiosity,
  whatsHot,
  unsubscribeUrl,
  referralCode,
  sponsor,
  storyTrends,
  comingUp,
}: DailyNewsletterConsoleV2Props) {
  const stories = news.map((item) => ({
    ...item,
    title: stripInternalNotes(item.title),
    body: stripInternalNotes(item.body),
  }));
  const lens = perspective ? stripInternalNotes(perspective).trim() : "";
  const deals = (whatsHot ?? [])
    .map((item) => ({ ...item, description: stripInternalNotes(item.description).trim() }))
    .filter((item) => item.description.length > 0);
  const factText = stripInternalNotes(curiosity.text).trim();
  const fact = factText
    ? parseCuriosityFact(factText, curiosity.source, new Date(`${publicationDate}T12:00:00Z`))
    : null;
  const regions = dealRegions(deals.map((d) => d.flag));
  const shareUrl = `${SITE}?ref=${referralCode}`;
  const webUrl = `${SITE}/issues/${publicationDate}`;
  const hero = stories[0];

  return (
    <Html lang="en">
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="x-apple-disable-message-reformatting" />
        <meta name="color-scheme" content="light dark" />
        <meta name="supported-color-schemes" content="light dark" />
        <style>{css}</style>
      </Head>
      <Preview>{hero ? hero.title : "Five critical payments insights. Zero noise. Daily."}</Preview>
      <Body className="page" style={{ margin: 0, padding: 0, background: C.page }}>
        <table {...table} className="page" style={{ background: C.page }}>
          <tbody>
            <tr>
              <td align="center" className="shell-cell" style={{ padding: "24px 0" }}>
                <table
                  {...table}
                  className="shell"
                  style={{ maxWidth: "600px", background: C.card, border: `1px solid ${C.rule}` }}
                >
                  <tbody>
                    {/* Header */}
                    <tr>
                      <td className="dark" style={{ background: C.dark, padding: "26px 32px 22px" }}>
                        <table {...table}>
                          <tbody>
                            <tr>
                              <td
                                style={{
                                  fontFamily: MONO,
                                  fontSize: "19px",
                                  lineHeight: "24px",
                                  fontWeight: 700,
                                  color: C.darkText,
                                  letterSpacing: "-0.3px",
                                }}
                              >
                                <span style={{ color: C.green }}>/</span>thepaymentsnerd
                                <span
                                  style={{
                                    display: "inline-block",
                                    width: "9px",
                                    height: "17px",
                                    background: C.green,
                                    verticalAlign: "-3px",
                                    marginLeft: "2px",
                                  }}
                                >
                                  &nbsp;
                                </span>
                              </td>
                              <td
                                align="right"
                                style={{
                                  fontFamily: MONO,
                                  fontSize: "12px",
                                  lineHeight: "18px",
                                  color: C.darkMuted,
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {shortDate(publicationDate)}
                              </td>
                            </tr>
                            <tr>
                              <td
                                colSpan={2}
                                style={{
                                  paddingTop: "14px",
                                  fontFamily: MONO,
                                  fontSize: "12px",
                                  lineHeight: "18px",
                                  color: C.darkMuted,
                                }}
                              >
                                <Ping />
                                {stories.length} {stories.length === 1 ? "story" : "stories"} · sources linked · 5 min
                                read
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </td>
                    </tr>

                    {sponsor ? (
                      <tr>
                        <td className="pad" style={{ padding: "18px 32px 0" }}>
                          <Label>presented by </Label>
                          <a
                            href={sponsor.url}
                            className="t-head"
                            style={{ fontFamily: MONO, fontSize: "14px", fontWeight: 700, color: C.text }}
                          >
                            {sponsor.name}
                          </a>
                        </td>
                      </tr>
                    ) : null}

                    {/* Index */}
                    {stories.length > 1 ? (
                      <>
                        <tr>
                          <td className="pad" style={{ padding: "28px 32px 8px" }}>
                            <Label>in this issue</Label>
                            <table {...table} style={{ marginTop: "8px" }}>
                              <tbody>
                                {stories.map((story, i) => (
                                  <tr key={`idx-${i}`}>
                                    <td
                                      width="34"
                                      valign="top"
                                      className="t-acc"
                                      style={{
                                        padding: "9px 0",
                                        fontFamily: MONO,
                                        fontSize: "12px",
                                        lineHeight: "20px",
                                        color: C.accent,
                                      }}
                                    >
                                      {pad(i + 1)}
                                    </td>
                                    <td valign="top" style={{ padding: "9px 0" }}>
                                      <a
                                        href={`#s${i + 1}`}
                                        className="t-head"
                                        style={{
                                          fontFamily: MONO,
                                          fontSize: "14px",
                                          lineHeight: "20px",
                                          fontWeight: 700,
                                          color: C.text,
                                          textDecoration: "none",
                                        }}
                                      >
                                        {story.title}
                                      </a>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </td>
                        </tr>
                        <Rule dashed />
                      </>
                    ) : null}

                    {/* Perspective */}
                    {lens ? (
                      <>
                        <tr>
                          <td className="pad" style={{ padding: "24px 32px 26px" }}>
                            <Label>
                              <Acc>{"//"}</Acc> perspective
                            </Label>
                            <table {...table} style={{ marginTop: "10px" }}>
                              <tbody>
                                <tr>
                                  <td width="2" className="b-acc" style={{ background: C.accent, width: "2px" }}>
                                    &nbsp;
                                  </td>
                                  <td
                                    className="t-soft"
                                    style={{
                                      paddingLeft: "16px",
                                      fontFamily: SANS,
                                      fontSize: "17px",
                                      lineHeight: "27px",
                                      color: C.soft,
                                    }}
                                  >
                                    {lens}
                                  </td>
                                </tr>
                              </tbody>
                            </table>
                          </td>
                        </tr>
                        <Rule />
                      </>
                    ) : null}

                    {/* Stories */}
                    {stories.map((story, i) => {
                      const lead = i === 0;
                      return (
                        <React.Fragment key={`story-${i}`}>
                          <tr>
                            <td className="pad" style={{ padding: lead ? "26px 32px" : "22px 32px" }}>
                              <a id={`s${i + 1}`} {...{ name: `s${i + 1}` }} />
                              <Label>
                                <Acc>{pad(i + 1)}</Acc> · {lead ? "lead · " : ""}src: {story.source.name}
                              </Label>
                              {lead ? (
                                <h1
                                  className="t-head h-lead"
                                  style={{
                                    margin: "10px 0 0",
                                    fontFamily: MONO,
                                    fontSize: "24px",
                                    lineHeight: "30px",
                                    fontWeight: 700,
                                    letterSpacing: "-0.4px",
                                    color: C.text,
                                  }}
                                >
                                  {story.title}
                                </h1>
                              ) : (
                                <h2
                                  className="t-head"
                                  style={{
                                    margin: "10px 0 0",
                                    fontFamily: MONO,
                                    fontSize: "18px",
                                    lineHeight: "25px",
                                    fontWeight: 700,
                                    letterSpacing: "-0.4px",
                                    color: C.text,
                                  }}
                                >
                                  {story.title}
                                </h2>
                              )}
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
                                {story.body}
                              </p>
                              <p style={{ margin: "12px 0 0" }}>
                                <a href={story.source.url} className="t-acc" style={link()}>
                                  read the source ↗
                                </a>
                              </p>
                              <TrendPills trends={storyTrends?.[i]} />
                            </td>
                          </tr>
                          <Rule />
                        </React.Fragment>
                      );
                    })}

                    {/* Did you know */}
                    {fact ? (
                      <tr>
                        <td className="pad" style={{ padding: "28px 32px" }}>
                          <Label>did you know</Label>
                          <table
                            {...table}
                            className="card"
                            style={{
                              marginTop: "12px",
                              background: C.page,
                              border: `1px solid ${C.rule}`,
                              borderRadius: "3px",
                            }}
                          >
                            <tbody>
                              <tr>
                                {fact.year ? (
                                  <td className="stack" width="150" valign="top" style={{ padding: "22px 0 22px 22px" }}>
                                    <div
                                      className="t-head yr"
                                      style={{
                                        fontFamily: MONO,
                                        fontSize: fact.year.length > 4 ? "38px" : "52px",
                                        lineHeight: "50px",
                                        fontWeight: 700,
                                        letterSpacing: "-2px",
                                        color: C.text,
                                      }}
                                    >
                                      {fact.year}
                                    </div>
                                    <div
                                      className="t-muted"
                                      style={{
                                        marginTop: "10px",
                                        fontFamily: MONO,
                                        fontSize: "12px",
                                        lineHeight: "20px",
                                        color: C.muted,
                                      }}
                                    >
                                      {fact.country ? (
                                        <>
                                          <CountryChip code={fact.country.code} /> {fact.country.name}
                                          <br />
                                        </>
                                      ) : null}
                                      {fact.yearsAgo ? `${fact.decade ? "~" : ""}${fact.yearsAgo} years ago` : null}
                                    </div>
                                  </td>
                                ) : null}
                                <td
                                  className={fact.year ? "stack stack-2" : undefined}
                                  valign="top"
                                  style={{ padding: fact.year ? "22px 22px 22px 18px" : "22px" }}
                                >
                                  <div
                                    className="t-head"
                                    style={{
                                      fontFamily: MONO,
                                      fontSize: "16px",
                                      lineHeight: "23px",
                                      fontWeight: 700,
                                      color: C.text,
                                    }}
                                  >
                                    {fact.hook}
                                  </div>
                                  {fact.why ? (
                                    <div
                                      className="t-rule"
                                      style={{ marginTop: "12px", paddingTop: "12px", borderTop: `1px dashed ${C.rule2}` }}
                                    >
                                      <Label>→ why it still matters</Label>
                                      <div
                                        className="t-soft"
                                        style={{
                                          marginTop: "4px",
                                          fontFamily: SANS,
                                          fontSize: "15px",
                                          lineHeight: "24px",
                                          color: C.soft,
                                        }}
                                      >
                                        {fact.why}
                                      </div>
                                    </div>
                                  ) : null}
                                  {fact.citation ? (
                                    <div style={{ marginTop: "12px" }}>
                                      <Label>
                                        source:{" "}
                                        {fact.citation.url ? (
                                          <a
                                            href={fact.citation.url}
                                            className="t-acc"
                                            style={{ color: C.accent, textDecoration: "underline" }}
                                          >
                                            {fact.citation.name} ↗
                                          </a>
                                        ) : (
                                          fact.citation.name
                                        )}
                                      </Label>
                                    </div>
                                  ) : null}
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </td>
                      </tr>
                    ) : null}

                    {/* What's hot, as a deals receipt */}
                    {deals.length > 0 ? (
                      <tr>
                        <td className="pad" style={{ padding: "6px 32px 28px" }}>
                          <table
                            {...table}
                            className="card"
                            style={{ background: C.card, border: `1px dashed ${C.rule2}`, borderRadius: "3px" }}
                          >
                            <tbody>
                              <tr>
                                <td style={{ padding: "18px 20px 8px" }}>
                                  <table {...table}>
                                    <tbody>
                                      <tr>
                                        <td
                                          className="t-head"
                                          style={{
                                            fontFamily: MONO,
                                            fontSize: "12px",
                                            lineHeight: "18px",
                                            fontWeight: 700,
                                            color: C.text,
                                            letterSpacing: "0.5px",
                                          }}
                                        >
                                          <Ping color={C.accent} />
                                          WHAT&apos;S HOT
                                        </td>
                                        <td
                                          align="right"
                                          className="t-muted"
                                          style={{ fontFamily: MONO, fontSize: "12px", lineHeight: "18px", color: C.muted }}
                                        >
                                          funding · m&amp;a · launches
                                        </td>
                                      </tr>
                                    </tbody>
                                  </table>
                                  <table {...table} style={{ marginTop: "12px" }}>
                                    <tbody>
                                      {deals.map((deal, i) => {
                                        const amount = dealAmount(deal.description);
                                        return (
                                          <tr key={`deal-${i}`}>
                                            <td
                                              className="t-rule"
                                              style={{ padding: "12px 0 0", borderTop: `1px dotted ${C.rule2}` }}
                                            >
                                              <table {...table}>
                                                <tbody>
                                                  <tr>
                                                    <td
                                                      width="34"
                                                      valign="top"
                                                      style={{ fontFamily: MONO, fontSize: "11px", lineHeight: "20px" }}
                                                    >
                                                      <CountryChip code={flagToCode(deal.flag)} />
                                                    </td>
                                                    <td
                                                      valign="top"
                                                      className="t-head"
                                                      style={{
                                                        fontFamily: MONO,
                                                        fontSize: "15px",
                                                        lineHeight: "20px",
                                                        fontWeight: 700,
                                                        color: C.text,
                                                      }}
                                                    >
                                                      {deal.company}
                                                      <span
                                                        className="t-muted"
                                                        style={{ fontWeight: 400, fontSize: "12px", color: C.muted }}
                                                      >
                                                        {"  "}
                                                        {String(deal.type).toLowerCase()}
                                                      </span>
                                                    </td>
                                                    <td
                                                      align="right"
                                                      valign="top"
                                                      className={amount ? "t-acc" : "t-muted"}
                                                      style={{
                                                        fontFamily: MONO,
                                                        fontSize: "15px",
                                                        lineHeight: "20px",
                                                        fontWeight: 700,
                                                        color: amount ? C.accent : C.muted,
                                                        whiteSpace: "nowrap",
                                                      }}
                                                    >
                                                      {amount ?? "·"}
                                                    </td>
                                                  </tr>
                                                  <tr>
                                                    <td />
                                                    <td
                                                      colSpan={2}
                                                      className="t-soft"
                                                      style={{
                                                        padding: "4px 0 12px",
                                                        fontFamily: SANS,
                                                        fontSize: "14px",
                                                        lineHeight: "21px",
                                                        color: C.soft,
                                                      }}
                                                    >
                                                      {deal.description}
                                                      {deal.source_url ? (
                                                        <>
                                                          {" "}
                                                          <a
                                                            href={deal.source_url}
                                                            className="t-acc"
                                                            style={{ fontFamily: MONO, fontSize: "12px", color: C.accent }}
                                                          >
                                                            read ↗
                                                          </a>
                                                        </>
                                                      ) : null}
                                                    </td>
                                                  </tr>
                                                </tbody>
                                              </table>
                                            </td>
                                          </tr>
                                        );
                                      })}
                                      <tr>
                                        <td
                                          className="t-rule"
                                          style={{ padding: "10px 0 4px", borderTop: `1px dashed ${C.rule2}` }}
                                        >
                                          <table {...table}>
                                            <tbody>
                                              <tr>
                                                <td
                                                  className="t-muted"
                                                  style={{ fontFamily: MONO, fontSize: "12px", color: C.muted }}
                                                >
                                                  {deals.length} {deals.length === 1 ? "move" : "moves"} ·{" "}
                                                  {regions.length} {regions.length === 1 ? "region" : "regions"}
                                                </td>
                                                <td
                                                  align="right"
                                                  className="t-muted"
                                                  style={{ fontFamily: MONO, fontSize: "12px", color: C.muted }}
                                                >
                                                  {regions.join(" / ")}
                                                </td>
                                              </tr>
                                            </tbody>
                                          </table>
                                        </td>
                                      </tr>
                                    </tbody>
                                  </table>
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </td>
                      </tr>
                    ) : null}

                    <ComingUpRail items={comingUp ?? []} />

                    {/* Share + next issue */}
                    <tr>
                      <td className="pad" style={{ padding: "4px 32px 32px" }}>
                        <table {...table} className="t-rule" style={{ borderTop: `1px solid ${C.rule}` }}>
                          <tbody>
                            <tr>
                              <td style={{ paddingTop: "24px" }}>
                                <div
                                  className="t-head"
                                  style={{
                                    fontFamily: MONO,
                                    fontSize: "16px",
                                    lineHeight: "23px",
                                    fontWeight: 700,
                                    color: C.text,
                                  }}
                                >
                                  Know someone who should read this before 9am?
                                </div>
                                <div
                                  className="t-soft"
                                  style={{
                                    marginTop: "6px",
                                    fontFamily: SANS,
                                    fontSize: "15px",
                                    lineHeight: "23px",
                                    color: C.soft,
                                  }}
                                >
                                  Forward it to a colleague, or send them your link.
                                </div>
                                <table role="presentation" cellPadding={0} cellSpacing={0} border={0} style={{ marginTop: "16px" }}>
                                  <tbody>
                                    <tr>
                                      <td className="btn" style={{ background: C.accent, borderRadius: "3px" }}>
                                        <a
                                          href={shareUrl}
                                          className="btn-a"
                                          style={{
                                            display: "inline-block",
                                            padding: "13px 22px",
                                            fontFamily: MONO,
                                            fontSize: "14px",
                                            fontWeight: 700,
                                            color: "#FFFFFF",
                                            textDecoration: "none",
                                          }}
                                        >
                                          share your link →
                                        </a>
                                      </td>
                                    </tr>
                                  </tbody>
                                </table>
                                <div
                                  className="t-muted"
                                  style={{
                                    marginTop: "14px",
                                    fontFamily: MONO,
                                    fontSize: "12px",
                                    lineHeight: "18px",
                                    color: C.muted,
                                  }}
                                >
                                  or post it on{" "}
                                  <a href={getXShareUrl(referralCode)} className="t-acc" style={{ color: C.accent }}>
                                    X
                                  </a>{" "}
                                  ·{" "}
                                  <a href={getLinkedInShareUrl(referralCode)} className="t-acc" style={{ color: C.accent }}>
                                    LinkedIn
                                  </a>
                                </div>
                                <div
                                  className="t-muted"
                                  style={{
                                    marginTop: "22px",
                                    fontFamily: MONO,
                                    fontSize: "12px",
                                    lineHeight: "18px",
                                    color: C.muted,
                                  }}
                                >
                                  next issue · {nextIssueLabel(publicationDate)} · 08:30 UTC · five stories, zero filler.
                                </div>
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </td>
                    </tr>

                    {/* Footer */}
                    <tr>
                      <td className="dark" style={{ background: C.dark, padding: "26px 32px 30px" }}>
                        <div
                          style={{
                            fontFamily: MONO,
                            fontSize: "15px",
                            lineHeight: "20px",
                            fontWeight: 700,
                            color: C.darkText,
                          }}
                        >
                          <span style={{ color: C.green }}>/</span>thepaymentsnerd
                        </div>
                        <div
                          style={{
                            marginTop: "8px",
                            fontFamily: SANS,
                            fontSize: "13px",
                            lineHeight: "20px",
                            color: C.darkSoft,
                          }}
                        >
                          Five critical payments insights. Zero noise. Daily. Made for the payments community by{" "}
                          <a
                            href="https://www.linkedin.com/in/cesarhernandezm"
                            style={{ color: C.darkLink, textDecoration: "underline" }}
                          >
                            Cesar Hernandez
                          </a>
                          .
                        </div>
                        <div
                          style={{
                            marginTop: "16px",
                            fontFamily: MONO,
                            fontSize: "12px",
                            lineHeight: "22px",
                            color: C.darkMuted,
                          }}
                        >
                          <a href={webUrl} style={{ color: C.darkLink, textDecoration: "underline" }}>
                            read on the web
                          </a>
                          {"  ·  "}
                          <a href={`${SITE}/archive`} style={{ color: C.darkLink, textDecoration: "underline" }}>
                            archive
                          </a>
                          {"  ·  "}
                          <a href={`${SITE}/trends`} style={{ color: C.darkLink, textDecoration: "underline" }}>
                            trends
                          </a>
                          {"  ·  "}
                          <a
                            href="mailto:cesar@thepaymentsnerd.co?subject=Sponsorship%20Inquiry%20%E2%80%94%20The%20Payments%20Nerd"
                            style={{ color: C.darkLink, textDecoration: "underline" }}
                          >
                            advertise
                          </a>
                          {"  ·  "}
                          <a href={unsubscribeUrl} style={{ color: C.darkLink, textDecoration: "underline" }}>
                            unsubscribe
                          </a>
                        </div>
                        <div
                          style={{
                            marginTop: "14px",
                            fontFamily: SANS,
                            fontSize: "12px",
                            lineHeight: "18px",
                            color: "#7C968A",
                          }}
                        >
                          You are receiving this because you subscribed at thepaymentsnerd.co. {formattedDate}.
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </td>
            </tr>
          </tbody>
        </table>
      </Body>
    </Html>
  );
}

function getXShareUrl(referralCode: string): string {
  const text = encodeURIComponent(
    "Just discovered /thepaymentsnerd - a daily AI-curated briefing on payments industry news. Worth checking out!",
  );
  const url = encodeURIComponent(`${SITE}?ref=${referralCode}`);
  return `https://twitter.com/intent/tweet?text=${text}&url=${url}`;
}

function getLinkedInShareUrl(referralCode: string): string {
  const url = encodeURIComponent(`${SITE}?ref=${referralCode}`);
  return `https://www.linkedin.com/sharing/share-offsite/?url=${url}`;
}
