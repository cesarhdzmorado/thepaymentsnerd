/* eslint-disable @typescript-eslint/no-explicit-any */

import { NextResponse } from "next/server";
import { Resend } from "resend";
import { isCronAuthorized } from "@/lib/cronAuth";
import {
  deliverCampaign,
  makeCampaignContentHash,
  registerCampaign,
} from "@/lib/emailDelivery";
import { makeToken } from "@/lib/emailTokens";
import { generateDailyNewsletterEmail, generateEmailSubject } from "@/lib/emailTemplate";
import { newsletterDateTags } from "@/lib/newsletterTag";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function GET(req: Request) {
  try {
    if (!isCronAuthorized(req)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: newsletter, error: newsletterError } = await supabaseAdmin
      .from("newsletters")
      .select("publication_date, content")
      .order("publication_date", { ascending: false })
      .limit(1)
      .single();

    if (newsletterError || !newsletter) {
      throw new Error("No newsletter found");
    }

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
    const campaignKey = `daily:${newsletter.publication_date}`;
    const proposedSubject = await generateEmailSubject(newsletter.content.news);
    const emailSubject = await registerCampaign(
      campaignKey,
      makeCampaignContentHash(newsletter.content),
      proposedSubject
    );
    const campaignTimestamp = Date.parse(`${newsletter.publication_date}T12:00:00Z`);
    if (!Number.isFinite(campaignTimestamp)) {
      throw new Error("Newsletter publication date is invalid");
    }

    // Webhook events carry tags but not custom headers, so per-edition
    // analytics (email_analytics.newsletter_date) come from this tag.
    const tags = newsletterDateTags(newsletter.publication_date);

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
        const html = await generateDailyNewsletterEmail({
          publicationDate: newsletter.publication_date,
          news: newsletter.content.news,
          perspective: newsletter.content.perspective,
          curiosity: newsletter.content.curiosity,
          whatsHot: newsletter.content.whats_hot,
          unsubscribeUrl,
          referralCode: subscriber.referralCode ?? "",
        });

        return {
          from: `The Payments Nerd <${from}>`,
          to: subscriber.email,
          subject: emailSubject,
          html,
          headers: {
            "X-Entity-Ref-ID": newsletter.publication_date,
            "List-Unsubscribe": `<${unsubscribeUrl}>`,
          },
          tags,
        };
      },
    });

    console.log("Daily delivery result", summary);
    return NextResponse.json(summary, {
      status: summary.ok ? 200 : 502,
      headers: summary.ok ? undefined : { "Retry-After": "900" },
    });
  } catch (error: any) {
    console.error("Daily send error:", error.message);
    return NextResponse.json(
      { ok: false, error: "Email delivery failed before completion" },
      { status: 500 }
    );
  }
}
