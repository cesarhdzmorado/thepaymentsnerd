import { NextResponse, type NextRequest } from "next/server";
import { createRateLimiter } from "@/lib/rateLimit";
import { renderShareCard } from "@/lib/shareCards";
import { parseShareRequest, shareFileName } from "@/lib/shareCopy";
import { loadShareCard } from "@/lib/shareData";

const CACHE = { "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400" };

// A render costs far more than a search. Repeat views stop at the CDN, so a
// person flicking through the studio stays well under this.
const rateLimit = createRateLimiter({ windowMs: 60_000, max: 30 });

function failure(status: number, message: string, headers: Record<string, string> = {}) {
  return NextResponse.json({ ok: false, message }, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

/** A PNG of one published story, issue, "did you know" or trend. It draws stored records, never text from the URL. */
export async function GET(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const retryAfter = ip ? rateLimit(ip) : 0;
  if (retryAfter > 0) {
    return failure(429, "Too many cards. Please try again in a minute.", { "Retry-After": String(retryAfter) });
  }

  const parsed = parseShareRequest(request.nextUrl.searchParams);
  if (!parsed.ok) return failure(400, parsed.message);

  try {
    const card = await loadShareCard(parsed.target);
    if (!card) return failure(404, "Nothing published matches this card.");
    // Rendered in full before replying: a streamed image that failed half way
    // would already have gone out as a cacheable 200.
    const png = await (await renderShareCard(card, parsed.look)).arrayBuffer();
    if (png.byteLength === 0) throw new Error("The card rendered empty");
    return new NextResponse(png, {
      headers: {
        ...CACHE,
        "Content-Type": "image/png",
        "Content-Disposition": `inline; filename="${shareFileName(parsed.target, parsed.look)}"`,
      },
    });
  } catch (error) {
    console.error("Share card failed:", error);
    return failure(503, "The card is unavailable right now.");
  }
}
