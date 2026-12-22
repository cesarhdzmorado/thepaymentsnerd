import { cache } from "react";
import type { Newsletter } from "@/components/home/HomeSections";
import { monthBounds } from "@/lib/archive";
import { sanitizeNewsletterContent } from "@/lib/internalNotes";
import { supabase } from "@/lib/supabaseClient";

function presentNewsletter(newsletter: Newsletter): Newsletter {
  return {
    ...newsletter,
    content: sanitizeNewsletterContent(newsletter.content),
  };
}

export const getLatestNewsletter = cache(async (): Promise<Newsletter | null> => {
  const { data, error } = await supabase
    .from("newsletters")
    .select("publication_date, content")
    .order("publication_date", { ascending: false })
    .limit(1)
    .single();

  if (error || !data) {
    console.error("Error fetching newsletter:", error?.message);
    return null;
  }

  return presentNewsletter(data as Newsletter);
});

export const getNewsletterByDate = cache(async (date: string): Promise<Newsletter | null> => {
  const { data, error } = await supabase
    .from("newsletters")
    .select("publication_date, content")
    .eq("publication_date", date)
    .single();

  if (error || !data) {
    console.error("Error fetching newsletter for date:", date, error?.message);
    return null;
  }

  return presentNewsletter(data as Newsletter);
});

/** The latest issues, newest first. Throws on a failed read. */
export async function getRecentNewsletters(limit: number): Promise<Newsletter[]> {
  const { data, error } = await supabase
    .from("newsletters")
    .select("publication_date, content")
    .order("publication_date", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Unable to fetch recent newsletters: ${error.message}`);
  return (data ?? []).map((row) => presentNewsletter(row as Newsletter));
}

export async function getAdjacentDates(
  currentDate: string
): Promise<{ prev: string | null; next: string | null }> {
  const { data: prevData } = await supabase
    .from("newsletters")
    .select("publication_date")
    .lt("publication_date", currentDate)
    .order("publication_date", { ascending: false })
    .limit(1)
    .single();

  const { data: nextData } = await supabase
    .from("newsletters")
    .select("publication_date")
    .gt("publication_date", currentDate)
    .order("publication_date", { ascending: true })
    .limit(1)
    .single();

  return {
    prev: prevData?.publication_date || null,
    next: nextData?.publication_date || null,
  };
}

// PostgREST caps a response at 1,000 rows by default, so long reads are paged.
const PAGE_SIZE = 500;

/** Every publication date, newest first. Throws on a failed read. */
export async function getPublicationDates(): Promise<string[]> {
  const dates: string[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("newsletters")
      .select("publication_date")
      .order("publication_date", { ascending: false })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(`Unable to fetch publication dates: ${error.message}`);
    dates.push(...(data ?? []).map((row) => row.publication_date as string));
    if ((data ?? []).length < PAGE_SIZE) return dates;
  }
}

/** Raw rows for one month ("2026-12"), in whatever shape they were stored. */
export async function getNewsletterRowsForMonth(monthKey: string): Promise<unknown[]> {
  const [year, month] = monthKey.split("-");
  const { start, end } = monthBounds(year, month);
  const { data, error } = await supabase
    .from("newsletters")
    .select("publication_date, content")
    .gte("publication_date", start)
    .lt("publication_date", end)
    .order("publication_date", { ascending: false });
  if (error) throw new Error(`Unable to fetch newsletters for ${monthKey}: ${error.message}`);
  return data ?? [];
}
