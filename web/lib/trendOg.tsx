import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { CONSOLE_PALETTE } from "@/lib/consolePalette";
import { truncateAtWord } from "@/lib/seo";

export const OG_SIZE = { width: 1200, height: 630 };

const COLOR = CONSOLE_PALETTE.dark;
const CHART_HEIGHT = 72;
const MAX_HEADLINE = 130;

/** Same steps as the issue card. */
export function ogHeadline(value: string): { text: string; fontSize: number } {
  const text = truncateAtWord(value, MAX_HEADLINE);
  return { text, fontSize: text.length <= 70 ? 60 : text.length <= 100 ? 52 : 46 };
}

/** The font and wordmark every generated card is drawn with. */
export async function loadCardAssets(): Promise<{ font: Buffer; wordmark: string }> {
  const [font, wordmark] = await Promise.all([
    readFile(join(process.cwd(), "fonts/JetBrainsMono-Bold.ttf")),
    readFile(join(process.cwd(), "fonts/wordmark-primary-dark.png")),
  ]);
  return { font, wordmark: `data:image/png;base64,${wordmark.toString("base64")}` };
}

/** Console social card for the trend pages. Mirrors app/issues/[date]/opengraph-image.tsx. */
export async function trendOgImage({
  corner,
  eyebrow,
  headline,
  footer,
  weekly,
}: {
  corner: string;
  eyebrow: string;
  headline: string;
  footer: string;
  weekly: number[];
}) {
  const { font, wordmark } = await loadCardAssets();
  const { text, fontSize } = ogHeadline(headline);
  const peak = Math.max(...weekly, 1);

  return new ImageResponse(
    (
      <div
        style={{
          background: COLOR.bg,
          color: COLOR.text,
          display: "flex",
          flexDirection: "column",
          fontFamily: "JetBrains Mono",
          height: "100%",
          justifyContent: "space-between",
          padding: "56px 64px",
          width: "100%",
        }}
      >
        <div style={{ alignItems: "center", display: "flex", justifyContent: "space-between" }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- Satori renders plain img tags only */}
          <img alt="" src={wordmark} width={380} height={40} />
          <div style={{ color: COLOR.muted, display: "flex", fontSize: 22 }}>{corner}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ color: COLOR.accent, display: "flex", fontSize: 22, marginBottom: 26 }}>{eyebrow}</div>
          <div
            style={{
              color: COLOR.textStrong,
              display: "flex",
              fontSize,
              fontWeight: 700,
              letterSpacing: -1.6,
              lineHeight: 1.14,
              maxWidth: 1060,
            }}
          >
            {text}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ alignItems: "flex-end", display: "flex", height: CHART_HEIGHT, marginBottom: 24 }}>
            {weekly.map((count, index) => (
              <div
                key={index}
                style={{
                  background: count === 0 ? COLOR.borderStrong : index >= weekly.length - 4 ? COLOR.accent : COLOR.borderInput,
                  height: count === 0 ? 2 : Math.max(6, Math.round((count / peak) * CHART_HEIGHT)),
                  marginRight: 6,
                  width: 18,
                }}
              />
            ))}
          </div>
          <div
            style={{
              borderTop: `1px solid ${COLOR.borderStrong}`,
              color: COLOR.muted,
              display: "flex",
              fontSize: 22,
              justifyContent: "space-between",
              paddingTop: 22,
            }}
          >
            <span>{footer}</span>
            <span style={{ color: COLOR.text }}>www.thepaymentsnerd.co</span>
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: [{ name: "JetBrains Mono", data: font, weight: 700, style: "normal" }] },
  );
}
