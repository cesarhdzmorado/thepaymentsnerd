import type { Metadata } from "next";
import { promises as fs } from "fs";
import path from "path";
import { notFound } from "next/navigation";
import { getAdjacentDates, getLatestNewsletter, getNewsletterByDate } from "@/lib/newsletters";
import { Footer } from "@/components/Footer";
import { IssuePager } from "@/components/IssuePager";
import { IssueSubscribeBar } from "@/components/IssueSubscribeBar";
import {
  CuriosityPanel,
  EditionStatus,
  LeadPanel,
  PerspectiveNote,
  StoryList,
  TomorrowNote,
  WhatsHotPanel,
  editionTitleDate,
  nextIssueWeekday,
  type Newsletter,
  type NewsletterContent,
} from "@/components/home/HomeSections";
import { StructuredData } from "@/components/StructuredData";
import { sanitizeNewsletterContent } from "@/lib/internalNotes";
import { isIssueDate, issueDescription, issuePath, issueTitle, issueUrl } from "@/lib/seo";
import { breadcrumbJsonLd, issueArticleJsonLd } from "@/lib/structuredData";
import { loadStoryTrends } from "@/lib/trendArchive";

export const revalidate = 900;

type IssuePageProps = {
  params: Promise<{ date: string }>;
  searchParams: Promise<{ local?: string }>;
};

async function getLocalIssue(date: string): Promise<Newsletter | null> {
  try {
    const filePath = path.join(process.cwd(), "public", "newsletter.json");
    const content = JSON.parse(await fs.readFile(filePath, "utf-8")) as NewsletterContent;
    return {
      publication_date: date,
      content: sanitizeNewsletterContent(content),
    };
  } catch (error) {
    console.error("Error loading local issue:", error);
    return null;
  }
}

export async function generateMetadata({ params }: IssuePageProps): Promise<Metadata> {
  const { date } = await params;
  if (!isIssueDate(date)) return { robots: { index: false, follow: false } };

  const newsletter = await getNewsletterByDate(date);
  if (!newsletter) return { robots: { index: false, follow: false } };

  const title = issueTitle(newsletter);
  const description = issueDescription(newsletter);
  const canonical = issuePath(date);
  const socialImage = `${issueUrl(date)}/opengraph-image`;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      type: "article",
      title,
      description,
      url: issueUrl(date),
      siteName: "/thepaymentsnerd",
      publishedTime: `${date}T07:00:00Z`,
      images: [{ url: socialImage, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [socialImage],
    },
  };
}

export default async function IssuePage({ params, searchParams }: IssuePageProps) {
  const { date } = await params;
  if (!isIssueDate(date)) notFound();
  const useLocalData = (await searchParams).local === "true";
  const [newsletter, adjacent, latest] = useLocalData
    ? [await getLocalIssue(date), { prev: null, next: null }, null]
    : await Promise.all([
        getNewsletterByDate(date),
        getAdjacentDates(date),
        getLatestNewsletter(),
      ]);
  if (!newsletter) notFound();

  const stories = newsletter.content.news ?? [];
  const trends = await loadStoryTrends(stories);
  const lead = stories[0];
  const rest = stories.slice(1);

  return (
    <>
      <StructuredData
        data={[
          issueArticleJsonLd(newsletter),
          breadcrumbJsonLd([
            { name: "Home", url: "https://www.thepaymentsnerd.co" },
            { name: "Archive", url: "https://www.thepaymentsnerd.co/archive" },
            { name: date, url: issueUrl(date) },
          ]),
        ]}
      />
      <div className="mx-auto w-full max-w-[900px] px-[18px] sm:px-10">
        <EditionStatus label="issue" storyCount={stories.length} />
        <h1 className="mt-[22px] font-mono text-[length:var(--fs-display)] font-bold leading-[var(--lh-display)] tracking-[var(--ls-display)] text-[var(--text-strong)] sm:mt-[34px]">
          {editionTitleDate(date)}
        </h1>
        <IssuePager
          prevDate={adjacent.prev}
          latestDate={latest?.publication_date ?? null}
          currentDate={date}
        />
        <PerspectiveNote text={newsletter.content.perspective} />
        {lead ? (
          <div className="mt-7">
            <LeadPanel story={lead} total={stories.length} trends={trends[0]} issueDate={date} />
          </div>
        ) : null}
        <IssueSubscribeBar
          heading="get tomorrow’s five in your inbox"
          source="issue"
          idPrefix="issue-subscribe"
        />
        <StoryList stories={rest} total={stories.length} trends={trends.slice(1)} issueDate={date} />
        <CuriosityPanel curiosity={newsletter.content.curiosity} now={new Date(`${date}T12:00:00Z`)} issueDate={date} />
        <WhatsHotPanel items={newsletter.content.whats_hot} />
        <IssueSubscribeBar
          heading="finished this issue? get tomorrow’s five"
          source="issue_end"
          idPrefix="issue-end-subscribe"
        />
        <TomorrowNote weekday={nextIssueWeekday(date)} />
      </div>
      <Footer />
    </>
  );
}
