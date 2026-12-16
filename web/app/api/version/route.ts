import { NextResponse } from "next/server";

// Reports the commit this deployment was built from, so the daily pipeline can
// confirm production is serving the commit it just pushed. A failed Vercel
// build leaves the previous deployment live, which the edition check alone
// cannot detect (the old deployment renders today's issue from Supabase).
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    { ok: true, commit: process.env.VERCEL_GIT_COMMIT_SHA ?? null },
    { headers: { "Cache-Control": "no-store" } },
  );
}
