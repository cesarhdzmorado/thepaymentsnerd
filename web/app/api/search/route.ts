import { NextResponse, type NextRequest } from "next/server";
import { createRateLimiter } from "@/lib/rateLimit";
import { MIN_QUERY_LENGTH, normalizeQuery } from "@/lib/searchText";
import { getTrendArchive } from "@/lib/trendArchive";
import { searchArchive } from "@/lib/trends";

const RESULT_LIMIT = 20;

// Read-only search over published issues. Nothing here is per-user, so the CDN
// can answer repeat queries.
const CACHE = { "Cache-Control": "public, max-age=60, s-maxage=900, stale-while-revalidate=86400" };

const NO_STORE = { "Cache-Control": "no-store" };

// The palette asks once per typing pause and remembers its answers, and repeat
// queries stop at the CDN, so only a script gets near this.
const rateLimit = createRateLimiter({ windowMs: 60_000, max: 60 });

export async function GET(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const retryAfter = ip ? rateLimit(ip) : 0;
  if (retryAfter > 0) {
    return NextResponse.json(
      { ok: false, message: "Too many searches. Please try again in a minute." },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(retryAfter) } },
    );
  }

  const query = normalizeQuery(request.nextUrl.searchParams.get("q") ?? "");
  if (query.length < MIN_QUERY_LENGTH) {
    return NextResponse.json({ ok: true, query, results: [] }, { headers: CACHE });
  }
  try {
    const { search } = await getTrendArchive();
    return NextResponse.json(
      { ok: true, query, results: searchArchive(search(), query, { limit: RESULT_LIMIT }) },
      { headers: CACHE },
    );
  } catch (error) {
    console.error("Archive search failed:", error);
    return NextResponse.json(
      { ok: false, message: "Search is unavailable right now." },
      { status: 503, headers: NO_STORE },
    );
  }
}
