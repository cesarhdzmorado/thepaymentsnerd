import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { getNewsletterByDate } from "@/lib/newsletters";
import { isIssueDate } from "@/lib/seo";

export const alt = "/thepaymentsnerd daily payments briefing";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

function headlineSize(length: number) {
  if (length <= 70) return 60;
  if (length <= 100) return 52;
  return 46;
}

function formatOgDate(date: string) {
  return new Date(`${date}T00:00:00`)
    .toLocaleDateString("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    })
    .replace(/,/g, "")
    .toLowerCase();
}

export default async function Image({ params }: { params: Promise<{ date: string }> }) {
  const { date } = await params;
  const newsletter = isIssueDate(date) ? await getNewsletterByDate(date) : null;
  const headline = newsletter?.content.news?.[0]?.title ?? "Five critical payments insights. Zero noise.";
  const storyCount = newsletter?.content.news?.length ?? 0;
  const [font, wordmark] = await Promise.all([
    readFile(join(process.cwd(), "fonts/JetBrainsMono-Bold.ttf")),
    readFile(join(process.cwd(), "fonts/wordmark-primary-dark.png")),
  ]);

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
          <img
            alt=""
            src={`data:image/png;base64,${wordmark.toString("base64")}`}
            width={380}
            height={40}
          />
          <div style={{ color: "#7C968A", display: "flex", fontSize: 22, fontWeight: 400 }}>
            {formatOgDate(date)}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ color: "#3DF28F", display: "flex", fontSize: 22, fontWeight: 500, marginBottom: 26 }}>
            {`story 01/${String(Math.max(storyCount, 1)).padStart(2, "0")} · lead`}
          </div>
          <div
            style={{
              color: "#F1F8F4",
              display: "flex",
              fontSize: headlineSize(headline.length),
              fontWeight: 700,
              letterSpacing: -1.6,
              lineHeight: 1.14,
              maxWidth: 1060,
            }}
          >
            {headline}
          </div>
        </div>
        <div
          style={{
            borderTop: "1px solid #2C4237",
            color: "#7C968A",
            display: "flex",
            fontSize: 22,
            fontWeight: 400,
            justifyContent: "space-between",
            paddingTop: 22,
          }}
        >
          <span>
            {storyCount > 0 ? `${storyCount} ${storyCount === 1 ? "story" : "stories"} · sources linked` : "sources linked"}
          </span>
          <span style={{ color: "#D6E3DB", fontWeight: 500 }}>www.thepaymentsnerd.co</span>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        {
          name: "JetBrains Mono",
          data: font,
          weight: 700,
          style: "normal",
        },
      ],
    },
  );
}
