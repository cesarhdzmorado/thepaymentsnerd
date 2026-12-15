import { cache } from "react";
import type { Newsletter } from "@/components/home/HomeSections";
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
