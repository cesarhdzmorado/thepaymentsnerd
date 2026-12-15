/**
 * Published-issue total for the homepage, from the same `newsletters` table
 * the archive index counts. A missing or failed read returns null so the
 * page can omit the figure instead of showing a placeholder.
 */
export type PublishedIssueCountResult = {
  count: number | null;
  error: { message: string } | null;
};

export function resolvePublishedIssueCount(count: number | null | undefined): number | null {
  if (typeof count !== "number" || !Number.isInteger(count) || count < 0) return null;
  return count;
}

export async function getPublishedIssueCount(
  query: () => PromiseLike<PublishedIssueCountResult>,
): Promise<number | null> {
  try {
    const { count, error } = await query();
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
