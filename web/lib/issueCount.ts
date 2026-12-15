/**
 * Published-issue total shared by the homepage and the archive.
 *
 * `newsletters.publication_date` is unique, so an exact row count is the
 * number of distinct issues. A missing or failed read returns null so neither
 * page shows a placeholder.
 */
export type PublishedIssueCountResult = {
  count: number | null;
  error: { message: string } | null;
};

export type NewslettersCountClient = {
  from: (table: "newsletters") => {
    select: (
      columns: "publication_date",
      options: { count: "exact"; head: true },
    ) => PromiseLike<PublishedIssueCountResult>;
  };
};

export function resolvePublishedIssueCount(count: number | null | undefined): number | null {
  if (typeof count !== "number" || !Number.isInteger(count) || count < 0) return null;
  return count;
}

export async function getPublishedIssueCount(client: NewslettersCountClient): Promise<number | null> {
  try {
    const { count, error } = await client
      .from("newsletters")
      .select("publication_date", { count: "exact", head: true });
    if (error) {
      console.error("Error fetching published issue count:", error.message);
      return null;
    }
    return resolvePublishedIssueCount(count);
  } catch (error) {
    console.error("Error fetching published issue count:", error);
    return null;
  }
}
