import type { ReactNode } from "react";
import { ImageResponse } from "next/og";
import { CONSOLE_PALETTE, type ConsolePalette } from "@/lib/consolePalette";
import {
  cardDate,
  clampLines,
  excerptLines,
  fitHeadline,
  HEADLINE_TRACKING,
  monoColumns,
  padStory,
  SHARE_FORMATS,
  type ShareCard,
  type ShareFormat,
  type ShareLook,
} from "@/lib/shareCopy";
import { loadCardAssets } from "@/lib/trendOg";

const SITE = "www.thepaymentsnerd.co";
const RECENT_WEEKS = 4;

/**
 * Type and spacing per format, in image pixels. Feeds show the tall formats at
 * about a third of their size on a phone, so those run larger.
 */
interface Scale {
  padX: number;
  padY: number;
  wordmark: number;
  /** Labels, header and footer. */
  meta: number;
  body: number;
  row: number;
  gap: number;
  rule: number;
  /** Least space between the body and the header and footer. */
  air: number;
  headline: number[];
  headlineLines: number;
  chart: number;
}

const SCALE: Record<ShareFormat, Scale> = {
  landscape: {
    padX: 64, padY: 52, wordmark: 340, meta: 22, body: 25, row: 22, gap: 22, rule: 1, air: 28,
    headline: [58, 52, 46, 42], headlineLines: 3, chart: 80,
  },
  square: {
    padX: 72, padY: 72, wordmark: 420, meta: 27, body: 33, row: 27, gap: 34, rule: 2, air: 44,
    headline: [80, 72, 64, 58, 52], headlineLines: 5, chart: 150,
  },
  portrait: {
    padX: 72, padY: 84, wordmark: 440, meta: 29, body: 34, row: 32, gap: 42, rule: 2, air: 56,
    headline: [96, 88, 80, 72, 64], headlineLines: 6, chart: 220,
  },
};

const HEADLINE_LEADING = 1.14;
const BODY_LEADING = 1.45;
const LABEL_LEADING = 1.3;

interface Frame {
  color: ConsolePalette;
  scale: Scale;
  format: ShareFormat;
  /** Room for the body: inside the padding, between the header and the footer. */
  width: number;
  height: number;
}

/** Text already broken into lines; Satori only has to place them. */
function Lines({ lines, size, color, leading, tracking = 0 }: { lines: string[]; size: number; color: string; leading: number; tracking?: number }) {
  return (
    <div style={{ color, display: "flex", flexDirection: "column", fontSize: size, letterSpacing: size * tracking, lineHeight: leading }}>
      {lines.map((line, index) => (
        <div key={index} style={{ display: "flex", whiteSpace: "pre" }}>{line}</div>
      ))}
    </div>
  );
}

/** The largest setting of `text` that fits `height`, so a long title never pushes the frame apart. */
function Headline({ frame, text, height, width = frame.width, sizes = frame.scale.headline, maxLines = frame.scale.headlineLines, leading = HEADLINE_LEADING }: {
  frame: Frame;
  text: string;
  height: number;
  width?: number;
  sizes?: number[];
  maxLines?: number;
  leading?: number;
}) {
  const { lines, fontSize } = fitHeadline(text, { width, sizes, maxLines, maxHeight: height, leading });
  return <Lines lines={lines} size={fontSize} color={frame.color.textStrong} leading={leading} tracking={HEADLINE_TRACKING} />;
}

function eyebrowHeight({ meta, gap }: Scale): number {
  return meta * LABEL_LEADING + gap;
}

function Eyebrow({ frame, label, detail, children }: { frame: Frame; label: string; detail: string; children?: ReactNode }) {
  const { color, scale } = frame;
  return (
    <div style={{ alignItems: "center", display: "flex", fontSize: scale.meta, height: scale.meta * LABEL_LEADING, justifyContent: "space-between", marginBottom: scale.gap }}>
      <div style={{ display: "flex" }}>
        <span style={{ color: color.accent }}>{label}</span>
        <span style={{ color: color.muted, whiteSpace: "pre" }}>{` ${detail}`}</span>
      </div>
      {children}
    </div>
  );
}

function pillHeight({ meta, rule }: Scale): number {
  return meta * 1.75 + rule * 2;
}

function Pills({ frame, labels }: { frame: Frame; labels: string[] }) {
  const { color, scale } = frame;
  return (
    <div style={{ display: "flex" }}>
      {labels.map((label, index) => (
        <div
          key={label}
          style={{
            alignItems: "center",
            border: `${scale.rule}px solid ${color.borderStrong}`,
            borderRadius: 3,
            color: color.muted,
            display: "flex",
            fontSize: scale.meta * 0.92,
            height: pillHeight(scale),
            marginLeft: index ? 14 : 0,
            padding: `0 ${scale.meta * 0.6}px`,
          }}
        >
          {label}
        </div>
      ))}
    </div>
  );
}

/** The PNG wordmark is drawn for dark. On light the same mark is set as text, with its cursor. */
function Wordmark({ frame, src }: { frame: Frame; src: string | null }) {
  const width = frame.scale.wordmark;
  // eslint-disable-next-line @next/next/no-img-element -- Satori renders plain img tags only
  if (src) return <img alt="" src={src} width={width} height={Math.round((width * 40) / 380)} />;
  const size = width / 9.54;
  return (
    <div style={{ alignItems: "center", color: frame.color.text, display: "flex", fontSize: size, letterSpacing: size * -0.04, lineHeight: 1 }}>
      <span style={{ color: frame.color.accent }}>/</span>
      <span>thepaymentsnerd</span>
      <div style={{ background: frame.color.accent, display: "flex", height: size * 0.85, marginLeft: size * 0.14, width: size * 0.5 }} />
    </div>
  );
}

function StoryBody({ card, frame }: { card: Extract<ShareCard, { kind: "story" }>; frame: Frame }) {
  const { color, scale, format, width, height } = frame;
  const excerpt = excerptLines(card.body, monoColumns(width, scale.body), 3);
  const pills = card.trends.length ? <Pills frame={frame} labels={card.trends} /> : null;
  // A wide card has no height to spare, so its pills share the first line.
  const pillsInline = format === "landscape";
  const used =
    eyebrowHeight(scale) +
    (excerpt.length ? scale.gap + excerpt.length * scale.body * BODY_LEADING : 0) +
    (pills && !pillsInline ? scale.gap + pillHeight(scale) : 0);
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <Eyebrow frame={frame} label="story" detail={`${padStory(card.story)}/${padStory(card.total)}${card.story === 1 ? " · lead" : ""}`}>
        {pillsInline ? pills : null}
      </Eyebrow>
      <Headline frame={frame} text={card.title} height={height - used} />
      {excerpt.length ? (
        <div style={{ display: "flex", marginTop: scale.gap }}>
          <Lines lines={excerpt} size={scale.body} color={color.textSoft} leading={BODY_LEADING} />
        </div>
      ) : null}
      {pills && !pillsInline ? <div style={{ display: "flex", marginTop: scale.gap }}>{pills}</div> : null}
    </div>
  );
}

function IssueBody({ card, frame }: { card: Extract<ShareCard, { kind: "issue" }>; frame: Frame }) {
  const { color, scale, format, width, height } = frame;
  const wide = format === "landscape";
  const [lead, ...rest] = card.titles;
  const indent = Math.round(scale.row * 2.4);
  const rowPad = Math.round(scale.row * (wide ? 0.4 : 0.5));
  const rows = rest.slice(0, 4).map((title) => clampLines(title, monoColumns(width - indent, scale.row), wide ? 1 : 2));
  const more = rest.length - rows.length;
  const used =
    eyebrowHeight(scale) +
    scale.gap +
    rows.reduce((sum, lines) => sum + lines.length * scale.row * 1.35 + rowPad * 2 + scale.rule, 0) +
    (more > 0 ? scale.meta * LABEL_LEADING : 0);
  const inset = wide ? 22 : 30;
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <Eyebrow frame={frame} label="issue" detail={`· ${card.titles.length} ${card.titles.length === 1 ? "story" : "stories"}`} />
      <div style={{ borderLeft: `${wide ? 4 : 6}px solid ${color.accent}`, display: "flex", paddingLeft: inset }}>
        <Headline
          frame={frame}
          text={lead}
          height={height - used}
          width={width - inset - 6}
          sizes={wide ? [44, 40, 36, 32] : format === "square" ? [64, 58, 52, 46, 42] : [80, 74, 68, 62, 56]}
          maxLines={4}
        />
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: scale.gap }}>
        {rows.map((lines, index) => (
          <div key={index} style={{ borderTop: `${scale.rule}px solid ${color.border}`, display: "flex", padding: `${rowPad}px 0` }}>
            <div style={{ color: color.accent, display: "flex", flexShrink: 0, fontSize: scale.row, lineHeight: 1.35, width: indent }}>{padStory(index + 2)}</div>
            <Lines lines={lines} size={scale.row} color={color.text} leading={1.35} />
          </div>
        ))}
        {more > 0 ? <div style={{ color: color.muted, display: "flex", fontSize: scale.meta, lineHeight: LABEL_LEADING }}>{`+${more} more`}</div> : null}
      </div>
    </div>
  );
}

/** Weekly bars as on the trend pages: scaled to the trend's own peak, so the peak is printed. */
function WeeklyBars({ frame, weekly, width }: { frame: Frame; weekly: number[]; width: number }) {
  const { color, scale } = frame;
  const peak = Math.max(...weekly, 1);
  const gap = Math.round(width / weekly.length / 4);
  const bar = Math.floor((width - gap * (weekly.length - 1)) / weekly.length);
  return (
    <div style={{ display: "flex", flexDirection: "column", width }}>
      <div style={{ alignItems: "flex-end", display: "flex", height: scale.chart, justifyContent: "space-between" }}>
        {weekly.map((count, index) => (
          <div
            key={index}
            style={{
              background: count === 0 ? color.borderStrong : index >= weekly.length - RECENT_WEEKS ? color.accent : color.borderInput,
              borderRadius: count === 0 ? 0 : 3,
              height: count === 0 ? 2 : Math.max(8, Math.round((count / peak) * scale.chart)),
              width: bar,
            }}
          />
        ))}
      </div>
      <div style={{ color: color.muted, display: "flex", fontSize: scale.meta, justifyContent: "space-between", lineHeight: LABEL_LEADING, marginTop: 14 }}>
        <span>{`per week, last ${weekly.length} weeks`}</span>
        <span>{`peak ${Math.max(...weekly)}`}</span>
      </div>
    </div>
  );
}

function TrendBody({ card, frame }: { card: Extract<ShareCard, { kind: "trend" }>; frame: Frame }) {
  const { color, scale, format, width, height } = frame;
  const wide = format === "landscape";
  const chartWidth = wide && card.next ? 500 : width;
  const nextWidth = wide ? width - chartWidth - 56 : width;
  const rule = wide ? 4 : 6;
  const event = card.next ? clampLines(card.next.event, monoColumns(nextWidth - rule - 22, scale.row), 3) : [];
  const label = scale.meta * LABEL_LEADING;
  const chartHeight = scale.chart + 14 + label;
  const nextHeight = card.next ? label + 10 + event.length * scale.row * 1.4 : 0;
  const used =
    eyebrowHeight(scale) + scale.gap + (wide ? Math.max(chartHeight, nextHeight) : chartHeight + (card.next ? scale.gap + nextHeight : 0));
  const coverage = `${card.total} ${card.total === 1 ? "story" : "stories"}`;
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <Eyebrow frame={frame} label={coverage} detail={card.latestDate ? `· latest ${cardDate(card.latestDate)}` : ""} />
      <Headline frame={frame} text={card.name} height={height - used} maxLines={4} />
      <div
        style={{
          alignItems: wide ? "flex-end" : "stretch",
          display: "flex",
          flexDirection: wide ? "row" : "column",
          justifyContent: "space-between",
          marginTop: scale.gap,
        }}
      >
        <WeeklyBars frame={frame} weekly={card.weekly} width={chartWidth} />
        {card.next ? (
          <div
            style={{
              borderLeft: `${rule}px solid ${color.accent}`,
              display: "flex",
              flexDirection: "column",
              marginTop: wide ? 0 : scale.gap,
              paddingLeft: 22,
              width: nextWidth,
            }}
          >
            <div style={{ color: color.accent, display: "flex", fontSize: scale.meta, lineHeight: LABEL_LEADING, marginBottom: 10 }}>
              {`next: ${card.next.date.toLowerCase()}, ${card.next.status}`}
            </div>
            <Lines lines={event} size={scale.row} color={color.text} leading={1.4} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

const CURIOSITY = {
  // The year sits beside the fact on a wide card and above it on a tall one.
  landscape: { year: 170, withYear: [40, 36, 32, 28, 25, 22], alone: [52, 46, 40, 36, 32, 28] },
  square: { year: 230, withYear: [52, 48, 44, 40, 36, 32, 28], alone: [68, 62, 56, 50, 44, 38, 32] },
  portrait: { year: 340, withYear: [58, 54, 50, 46, 42, 38, 34], alone: [80, 72, 64, 58, 52, 46, 40] },
} satisfies Record<ShareFormat, { year: number; withYear: number[]; alone: number[] }>;

function CuriosityBody({ card, frame }: { card: Extract<ShareCard, { kind: "curiosity" }>; frame: Frame }) {
  const { color, scale, format, width, height } = frame;
  const wide = format === "landscape";
  const sizes = CURIOSITY[format];
  const yearWidth = wide ? 350 : width;
  const textWidth = wide && card.year ? width - yearWidth - 48 : width;
  // "1970s" is a character wider than "1971".
  const yearSize = Math.min(sizes.year, Math.floor(yearWidth / ((card.year?.length ?? 4) * 0.54)));
  const sourceSize = scale.meta * 0.92;
  const source = card.sourceName ? clampLines(`source: ${card.sourceName}`, monoColumns(textWidth, sourceSize), 2) : [];
  const chipHeight = scale.meta * 1.6;
  // On the square card the country stands beside the year, to leave the height to the fact.
  const stacked = format !== "square";
  const yearHeight = yearSize * 0.9 + (card.country && stacked ? scale.gap + chipHeight : 0);
  const used =
    eyebrowHeight(scale) +
    (card.year && !wide ? yearHeight + scale.gap : 0) +
    (source.length ? scale.gap + source.length * sourceSize * 1.4 : 0);
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <Eyebrow frame={frame} label="did you know" detail="· payments history" />
      <div style={{ alignItems: wide ? "center" : "stretch", display: "flex", flexDirection: wide ? "row" : "column" }}>
        {card.year ? (
          <div
            style={{
              alignItems: stacked ? "flex-start" : "flex-end",
              display: "flex",
              flexDirection: stacked ? "column" : "row",
              flexShrink: 0,
              marginRight: wide ? 48 : 0,
              width: yearWidth,
            }}
          >
            {/* The first digit's own margin would leave the year short of the left edge. */}
            <div style={{ color: color.textStrong, display: "flex", fontSize: yearSize, letterSpacing: yearSize * -0.06, lineHeight: 0.9, marginLeft: yearSize * -0.06 }}>
              {card.year}
            </div>
            {card.country ? (
              <div style={{ alignItems: "center", color: color.muted, display: "flex", fontSize: scale.meta, height: chipHeight, marginBottom: stacked ? 0 : yearSize * 0.1, marginLeft: stacked ? 0 : 24, marginTop: stacked ? scale.gap : 0 }}>
                <div style={{ alignItems: "center", border: `${scale.rule}px solid ${color.borderStrong}`, borderRadius: 3, color: color.text, display: "flex", height: chipHeight, marginRight: 14, padding: "0 12px" }}>
                  {card.country.code}
                </div>
                {card.country.name}
              </div>
            ) : null}
          </div>
        ) : null}
        <div style={{ display: "flex", flexDirection: "column", marginTop: wide || !card.year ? 0 : scale.gap }}>
          <Headline
            frame={frame}
            text={card.hook}
            height={height - used}
            width={textWidth}
            sizes={card.year ? sizes.withYear : sizes.alone}
            maxLines={8}
            leading={1.25}
          />
          {source.length ? (
            <div style={{ display: "flex", marginTop: scale.gap }}>
              <Lines lines={source} size={sourceSize} color={color.muted} leading={1.4} />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function Body({ card, frame }: { card: ShareCard; frame: Frame }): ReactNode {
  switch (card.kind) {
    case "story":
      return <StoryBody card={card} frame={frame} />;
    case "issue":
      return <IssueBody card={card} frame={frame} />;
    case "trend":
      return <TrendBody card={card} frame={frame} />;
    case "curiosity":
      return <CuriosityBody card={card} frame={frame} />;
  }
}

function footerNote(card: ShareCard): string {
  if (card.kind === "story" && card.sourceName) return `src: ${card.sourceName}`;
  if (card.kind === "curiosity") return "one fact, every issue";
  return "sources linked";
}

/** One share card as a PNG response. */
export async function renderShareCard(card: ShareCard, { format, theme }: ShareLook): Promise<ImageResponse> {
  const { font, wordmark } = await loadCardAssets();
  const size = SHARE_FORMATS[format];
  const scale = SCALE[format];
  const color = CONSOLE_PALETTE[theme];
  const headerHeight = Math.max((scale.wordmark * 40) / 380, scale.meta * LABEL_LEADING);
  const footerHeight = scale.rule + scale.meta + scale.meta * LABEL_LEADING;
  const frame: Frame = {
    color,
    scale,
    format,
    width: size.width - scale.padX * 2,
    height: size.height - scale.padY * 2 - headerHeight - footerHeight - scale.air * 2,
  };
  const noteColumns = monoColumns(frame.width, scale.meta) - SITE.length - 3;

  return new ImageResponse(
    (
      <div
        style={{
          background: color.bg,
          color: color.text,
          display: "flex",
          flexDirection: "column",
          fontFamily: "JetBrains Mono",
          fontWeight: 700,
          height: "100%",
          justifyContent: "space-between",
          padding: `${scale.padY}px ${scale.padX}px`,
          width: "100%",
        }}
      >
        <div style={{ alignItems: "center", display: "flex", height: headerHeight, justifyContent: "space-between" }}>
          <Wordmark frame={frame} src={theme === "dark" ? wordmark : null} />
          <div style={{ color: color.muted, display: "flex", fontSize: scale.meta }}>
            {card.kind === "trend" ? "trend dossier" : cardDate(card.date)}
          </div>
        </div>
        <Body card={card} frame={frame} />
        <div
          style={{
            borderTop: `${scale.rule}px solid ${color.borderStrong}`,
            color: color.muted,
            display: "flex",
            fontSize: scale.meta,
            justifyContent: "space-between",
            lineHeight: LABEL_LEADING,
            paddingTop: scale.meta,
          }}
        >
          <span>{clampLines(footerNote(card), noteColumns, 1)[0]}</span>
          <span style={{ color: color.text }}>{SITE}</span>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "JetBrains Mono", data: font, weight: 700, style: "normal" }] },
  );
}
