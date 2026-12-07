/* eslint-disable @typescript-eslint/no-explicit-any */

import { readFileSync } from "fs";
import { join } from "path";
import { NextResponse } from "next/server";
import { Resend } from "resend";
import { parseAnalysisMarkdown, generateAnalysisEmail } from "@/lib/analysisTemplate";
import { isCronAuthorized } from "@/lib/cronAuth";
import {
  deliverCampaign,
  makeCampaignContentHash,
  registerCampaign,
} from "@/lib/emailDelivery";
import { makeToken } from "@/lib/emailTokens";
import { newsletterDateTags } from "@/lib/newsletterTag";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function POST(req: Request) {
  try {
    if (!isCronAuthorized(req)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { filename } = await req.json();
    if (!filename || typeof filename !== "string") {
      return NextResponse.json(
        { ok: false, message: "Missing 'filename' in request body" },
        { status: 400 }
      );
    }

    const sanitized = filename.replace(/[^a-zA-Z0-9._-]/g, "");
    if (sanitized !== filename) {
      return NextResponse.json(
        { ok: false, message: "Invalid filename" },
        { status: 400 }
      );
    }

    let raw: string;
    try {
      raw = readFileSync(join(process.cwd(), "public", "analyses", sanitized), "utf-8");
    } catch {
      return NextResponse.json(
        { ok: false, message: `File not found: analyses/${sanitized}` },
        { status: 404 }
      );
    }

    const { frontmatter, bodyHtml } = parseAnalysisMarkdown(raw);
    const { data: subscribers, error: subscriberError } = await supabaseAdmin
      .from("subscribers")
      .select("id, email, referral_code")
      .eq("status", "active")
      .order("created_at", { ascending: true });

    if (subscriberError) {
      throw new Error("Failed to load subscribers");
    }

    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.EMAIL_FROM;
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
    const secret = process.env.SUBSCRIBE_TOKEN_SECRET;
    if (!apiKey || !from || !siteUrl || !secret) {
      throw new Error("Email delivery configuration is incomplete");
    }

    const resend = new Resend(apiKey);
    const campaignKey = `analysis:${sanitized}`;
    const emailSubject = await registerCampaign(
      campaignKey,
      makeCampaignContentHash(raw),
      frontmatter.subject
    );
    const campaignTimestamp = Date.parse(`${frontmatter.date}T12:00:00Z`);
    if (!Number.isFinite(campaignTimestamp)) {
      throw new Error("Analysis publication date is invalid");
    }
    const refId = `analysis-${frontmatter.date}`;
    const tags = newsletterDateTags(refId);
    console.log(
      `Starting ${campaignKey} for ${subscribers?.length || 0} active subscribers`
    );

    const summary = await deliverCampaign({
      campaignKey,
      recipients: (subscribers ?? []).map((subscriber) => ({
        id: subscriber.id,
        email: subscriber.email,
        referralCode: subscriber.referral_code,
      })),
      resend,
      buildEmail: async (subscriber) => {
        const token = makeToken(
          subscriber.email,
          "unsubscribe",
          secret,
          365 * 24,
          campaignTimestamp
        );
        const unsubscribeUrl = `${siteUrl}/api/unsubscribe?token=${encodeURIComponent(token)}`;
        const html = await generateAnalysisEmail({
          frontmatter,
          bodyHtml,
          unsubscribeUrl,
          referralCode: subscriber.referralCode ?? "",
        });

        return {
          from: `The Payments Nerd <${from}>`,
          to: subscriber.email,
          subject: emailSubject,
          html,
          headers: {
            "X-Entity-Ref-ID": refId,
            "List-Unsubscribe": `<${unsubscribeUrl}>`,
          },
          tags,
        };
      },
    });

    console.log("Analysis delivery result", summary);
    return NextResponse.json(
      { ...summary, analysis: frontmatter.title },
      {
        status: summary.ok ? 200 : 502,
        headers: summary.ok ? undefined : { "Retry-After": "900" },
      }
    );
  } catch (error: any) {
    console.error("Analysis send error:", error.message);
    return NextResponse.json(
      { ok: false, message: error.message || "Failed" },
      { status: 500 }
    );
  }
}
