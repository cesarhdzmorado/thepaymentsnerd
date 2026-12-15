export const revalidate = 900;

import { Suspense } from "react";
import { promises as fs } from "fs";
import path from "path";
import { Footer } from "@/components/Footer";
import {
  AlsoWorthKnowing,
  CuriosityPanel,
  EditionStatus,
  LeadPanel,
  PerspectiveLine,
  SubscribePanel,
  TomorrowNote,
  WhatsHotPanel,
  editionStatusDate,
  nextIssueWeekday,
} from "@/components/home/HomeSections";
import type {
  Newsletter,
  NewsletterContent,
} from "@/components/home/HomeSections";
import { ScrollToTop } from "@/components/ScrollToTop";
import { SubscribeForm } from "@/components/SubscribeForm";
import { sanitizeNewsletterContent } from "@/lib/internalNotes";
import { getPublishedIssueCount } from "@/lib/issueCount";
import { getLatestNewsletter, getNewsletterByDate } from "@/lib/newsletters";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { supabase } from "@/lib/supabaseClient";

function presentNewsletter(newsletter: Newsletter): Newsletter {
  return {
    ...newsletter,
    content: sanitizeNewsletterContent(newsletter.content),
  };
}

async function getLocalNewsletter(): Promise<Newsletter | null> {
  try {
    const filePath = path.join(process.cwd(), "public", "newsletter.json");
    const fileContent = await fs.readFile(filePath, "utf-8");
    const content = JSON.parse(fileContent) as NewsletterContent;
    const today = new Date().toISOString().split("T")[0];

    return presentNewsletter({
      publication_date: today,
      content,
    });
  } catch (error) {
    console.error("Error loading local newsletter:", error);
    return null;
  }
}

async function getSubscriberCount(): Promise<number> {
  try {
    const { count, error } = await supabaseAdmin
      .from("subscribers")
      .select("*", { count: "exact", head: true });

    if (error) {
      console.error("Error fetching subscriber count:", error.message);
      return 0;
    }

    return count || 0;
  } catch (error) {
    // Previews have no service key; show the page without the count.
    console.error("Subscriber count unavailable:", error);
    return 0;
  }
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; local?: string }>;
}) {
  const params = await searchParams;
  const requestedDate = params.date;
  const useLocalData = params.local === "true";

  let newsletter: Newsletter | null;

  if (useLocalData) {
    newsletter = await getLocalNewsletter();
  } else if (requestedDate) {
    newsletter = await getNewsletterByDate(requestedDate);
  } else {
    newsletter = await getLatestNewsletter();
  }

  const subscriberCount = useLocalData ? 0 : await getSubscriberCount();
  // Same helper as the archive. Local preview and a failed read omit the figure.
  const issuesShipped = useLocalData ? null : await getPublishedIssueCount(supabase);
  const roundedCount =
    subscriberCount > 10
      ? Math.floor(subscriberCount / 10) * 10
      : subscriberCount;
  const proof =
    roundedCount > 10
      ? `joined by ${roundedCount.toLocaleString()}+ product, risk and partnerships leads`
      : undefined;

  if (!newsletter) {
    return (
      <div className="relative min-h-screen">
        <section className="mx-auto flex min-h-[70vh] max-w-3xl flex-col items-start justify-center px-[18px] sm:px-10">
          <p className="label-mono label-mono--accent mb-4">tomorrow’s edition</p>
          <h1 className="mb-4 font-mono text-[30px] font-bold leading-[1.15] tracking-[-0.04em] text-[var(--text-strong)] sm:text-[44px]">
            Brewing now.
            <br />
            <span className="text-[var(--accent)]">Ready tomorrow morning.</span>
          </h1>
          <p className="mb-8 max-w-[44ch] font-sans text-[length:var(--fs-body)] leading-[var(--lh-body)] text-[var(--text-soft)]">
            Five critical payments insights are on the way. Subscribe and we&apos;ll
            deliver them straight to your inbox.
          </p>
          <div id="subscribe" className="w-full max-w-xl scroll-mt-24">
            <Suspense fallback={null}>
              <SubscribeForm source="empty_state" idPrefix="empty-subscribe" />
            </Suspense>
          </div>
        </section>
      </div>
    );
  }

  const stories = newsletter.content.news ?? [];
  const heroStory = stories.length > 0 ? stories[0] : null;
  const quickHits = stories.length > 1 ? stories.slice(1) : [];

  return (
    <div className="relative min-h-screen">
      {useLocalData && (
        <div className="bg-[var(--accent)] py-2 text-center font-mono text-[12px] text-[var(--accent-ink)]">
          local preview · loading from public/newsletter.json
        </div>
      )}

      <div className="mx-auto w-full max-w-[1180px] px-[18px] sm:px-10">
        <EditionStatus
          label={editionStatusDate(newsletter.publication_date)}
          storyCount={stories.length}
          issueCount={issuesShipped}
        />
        <p className="mt-[26px] font-mono text-[length:var(--fs-label)] leading-[1.5] text-[var(--muted)]">
          five critical payments insights. zero noise. daily.
        </p>

        <div className="mt-5 grid items-start gap-4 sm:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] sm:gap-6">
          <div className="min-w-0">
            <PerspectiveLine text={newsletter.content.perspective} />
            {heroStory ? <LeadPanel story={heroStory} total={stories.length} /> : null}
          </div>
          <SubscribePanel proof={proof}>
            <Suspense fallback={null}>
              <SubscribeForm source="homepage" />
            </Suspense>
          </SubscribePanel>
        </div>

        <AlsoWorthKnowing stories={quickHits} total={stories.length} />
        <CuriosityPanel curiosity={newsletter.content.curiosity} />
        <WhatsHotPanel items={newsletter.content.whats_hot} />
        <TomorrowNote weekday={nextIssueWeekday(newsletter.publication_date)} />
      </div>

      <Footer />
      <ScrollToTop />
    </div>
  );
}
