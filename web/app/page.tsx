export const revalidate = 900;

import { Suspense } from "react";
import { promises as fs } from "fs";
import path from "path";
import { Footer } from "@/components/Footer";
import { CommandPalette, type PaletteCommand } from "@/components/home/CommandPalette";
import {
  BootSequence,
  CuriosityPanel,
  EditionStatus,
  LeadPanel,
  PerspectiveNote,
  StoryDrawer,
  SubscribePanel,
  WhatsHotPanel,
  editionStatusDate,
} from "@/components/home/HomeSections";
import { NextDrop } from "@/components/home/NextDrop";
import type {
  Newsletter,
  NewsletterContent,
} from "@/components/home/HomeSections";
import { ScrollToTop } from "@/components/ScrollToTop";
import { SubscribeForm } from "@/components/SubscribeForm";
import { sanitizeNewsletterContent, stripInternalNotes } from "@/lib/internalNotes";
import { getPublishedIssueCount } from "@/lib/issueCount";
import { getLatestNewsletter, getNewsletterByDate } from "@/lib/newsletters";
import { loadStoryTrends } from "@/lib/trendArchive";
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
  // The local preview is not a published issue, so there is no card to link to.
  const issueDate = useLocalData ? undefined : newsletter.publication_date;
  const trends = await loadStoryTrends(stories);
  const heroStory = stories.length > 0 ? stories[0] : null;
  const quickHits = stories.length > 1 ? stories.slice(1) : [];
  const storyId = (index: number) => `story-${String(index + 1).padStart(2, "0")}`;
  const commands: PaletteCommand[] = [
    ...stories.map((story, index) => ({
      group: `story ${String(index + 1).padStart(2, "0")}`,
      label: stripInternalNotes(story.title),
      target: storyId(index),
    })),
    { group: "action", label: "subscribe", target: "subscribe", focus: "subscribe-email" },
    { group: "section", label: "did you know", target: "did-you-know" },
    { group: "section", label: "what's hot", target: "whats-hot" },
  ];

  return (
    <div className="relative min-h-screen">
      <BootSequence issueDate={newsletter.publication_date} storyCount={stories.length} />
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
        >
          <CommandPalette commands={commands} />
        </EditionStatus>

        <PerspectiveNote text={newsletter.content.perspective} />

        <div className="mt-7 grid items-start gap-4 sm:mt-9 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)] lg:gap-6">
          {heroStory ? (
            <LeadPanel id={storyId(0)} story={heroStory} total={stories.length} trends={trends[0]} issueDate={issueDate} />
          ) : (
            <div />
          )}
          <SubscribePanel proof={proof}>
            <Suspense fallback={null}>
              <SubscribeForm source="homepage" />
            </Suspense>
          </SubscribePanel>
        </div>

        <StoryDrawer stories={quickHits} total={stories.length} trends={trends.slice(1)} issueDate={issueDate} />
        <CuriosityPanel
          curiosity={newsletter.content.curiosity}
          now={new Date(`${newsletter.publication_date}T12:00:00Z`)}
          issueDate={issueDate}
        />
        <WhatsHotPanel items={newsletter.content.whats_hot} />
        <NextDrop />
      </div>

      <Footer />
      <ScrollToTop />
    </div>
  );
}
