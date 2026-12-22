import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { truncateAtWord } from "@/lib/seo";

export const OG_SIZE = { width: 1200, height: 630 };

const CHART_HEIGHT = 72;
const MAX_HEADLINE = 130;

/** Same steps as the issue card. */
export function ogHeadline(value: string): { text: string; fontSize: number } {
  const text = truncateAtWord(value, MAX_HEADLINE);
  return { text, fontSize: text.length <= 70 ? 60 : text.length <= 100 ? 52 : 46 };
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
  const [font, wordmark] = await Promise.all([
    readFile(join(process.cwd(), "fonts/JetBrainsMono-Bold.ttf")),
    readFile(join(process.cwd(), "fonts/wordmark-primary-dark.png")),
  ]);
  const { text, fontSize } = ogHeadline(headline);
  const peak = Math.max(...weekly, 1);

  return new ImageResponse(
    (
      <div
        style={{
          background: "#0A0F0D",
          color: "#D6E3DB",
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
          <img alt="" src={`data:image/png;base64,${wordmark.toString("base64")}`} width={380} height={40} />
          <div style={{ color: "#7C968A", display: "flex", fontSize: 22 }}>{corner}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ color: "#3DF28F", display: "flex", fontSize: 22, marginBottom: 26 }}>{eyebrow}</div>
          <div
            style={{
              color: "#F1F8F4",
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
                  background: count === 0 ? "#2C4237" : index >= weekly.length - 4 ? "#3DF28F" : "#5B776A",
                  height: count === 0 ? 2 : Math.max(6, Math.round((count / peak) * CHART_HEIGHT)),
                  marginRight: 6,
                  width: 18,
                }}
              />
            ))}
          </div>
          <div
            style={{
              borderTop: "1px solid #2C4237",
              color: "#7C968A",
              display: "flex",
              fontSize: 22,
              justifyContent: "space-between",
              paddingTop: 22,
            }}
          >
            <span>{footer}</span>
            <span style={{ color: "#D6E3DB" }}>www.thepaymentsnerd.co</span>
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: [{ name: "JetBrains Mono", data: font, weight: 700, style: "normal" }] },
  );
}
