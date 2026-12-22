/** What the share studio can show, and how its state maps to a card. Pure and safe in the browser. */
import { isIssueDate } from "./seo";
import {
  DEFAULT_LOOK,
  isShareFormat,
  isShareKind,
  isShareTheme,
  parseStoryNumber,
  type PostDrafts,
  type ShareKind,
  type ShareLook,
  type ShareTarget,
} from "./shareCopy";

export interface StudioStory {
  story: number;
  title: string;
  draft: PostDrafts;
}

export interface StudioIssue {
  date: string;
  draft: PostDrafts;
  curiosityDraft: PostDrafts | null;
  stories: StudioStory[];
}

export interface StudioTrend {
  slug: string;
  name: string;
  draft: PostDrafts;
}

/** Every control's value. Those the current kind does not use are kept for when it is changed back. */
export interface StudioSelection extends ShareLook {
  kind: ShareKind;
  date: string;
  story: number;
  slug: string;
}

type RawParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function requestedIssueDate(params: RawParams): string | null {
  const date = first(params.date);
  return date && isIssueDate(date) ? date : null;
}

/** The issues a kind can be made from. Not every issue carries a "did you know". */
export function issuesFor(kind: ShareKind, issues: StudioIssue[]): StudioIssue[] {
  return kind === "curiosity" ? issues.filter((issue) => issue.curiosityDraft) : issues;
}

/** Point the selection at records that exist, falling back to the newest issue, story 1 and the first trend. */
export function settleSelection(selection: StudioSelection, issues: StudioIssue[], trends: StudioTrend[]): StudioSelection {
  const offered = issuesFor(selection.kind, issues);
  const issue = offered.find(({ date }) => date === selection.date) ?? offered[0];
  const story = issue?.stories.find((item) => item.story === selection.story) ?? issue?.stories[0];
  const trend = trends.find(({ slug }) => slug === selection.slug) ?? trends[0];
  return {
    ...selection,
    date: issue?.date ?? selection.date,
    story: story?.story ?? 1,
    slug: trend?.slug ?? "",
  };
}

/** Lenient, unlike the image endpoint: a bad link opens the studio on something shareable. */
export function initialSelection(params: RawParams, issues: StudioIssue[], trends: StudioTrend[]): StudioSelection {
  const kind = first(params.kind);
  const format = first(params.format);
  const theme = first(params.theme);
  return settleSelection(
    {
      kind: isShareKind(kind) ? kind : "story",
      date: requestedIssueDate(params) ?? "",
      story: parseStoryNumber(first(params.story)) ?? 1,
      slug: first(params.slug) ?? "",
      format: isShareFormat(format) ? format : DEFAULT_LOOK.format,
      theme: isShareTheme(theme) ? theme : DEFAULT_LOOK.theme,
    },
    issues,
    trends,
  );
}

/** The card for a settled selection and its post, or null when there is no record of that kind. */
export function selectedCard(
  { kind, date, story, slug }: StudioSelection,
  issues: StudioIssue[],
  trends: StudioTrend[],
): { target: ShareTarget; draft: PostDrafts } | null {
  if (kind === "trend") {
    const trend = trends.find((item) => item.slug === slug);
    return trend ? { target: { kind, slug }, draft: trend.draft } : null;
  }
  const issue = issues.find((item) => item.date === date);
  if (!issue) return null;
  if (kind === "issue") return { target: { kind, date }, draft: issue.draft };
  if (kind === "curiosity") return issue.curiosityDraft ? { target: { kind, date }, draft: issue.curiosityDraft } : null;
  const item = issue.stories.find((entry) => entry.story === story);
  return item ? { target: { kind, date, story }, draft: item.draft } : null;
}
