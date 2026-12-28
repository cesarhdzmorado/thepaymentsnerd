import { render } from "@react-email/render";
import DailyNewsletter from "../emails/DailyNewsletter";
import { DailyNewsletterConsole } from "../emails/DailyNewsletterConsole";
import { DailyNewsletterConsoleV2 } from "../emails/DailyNewsletterConsoleV2";
import { loadDailyEmailTrendExtras } from "./emailTrends";
import { stripInternalNotes } from "./internalNotes";
import { ensureHttps } from "./publicationNames";
import OpenAI from "openai";

interface Source {
  name: string;
  url: string;
}

interface NewsItem {
  title: string;
  body: string;
  source: Source;
}

interface Curiosity {
  text: string;
  source?: Source;  // Source is now optional for creative curiosity facts
}

const INLINE_CURIOSITY_SOURCE = /\s+Source:\s*(.+?)\s+(?:—|-)\s+(https?:\/\/\S+)\s*$/i;

export function normalizeCuriosity(curiosity: Curiosity): Curiosity {
  const text = curiosity.text.trim();

  if (curiosity.source && typeof curiosity.source.url === "string") {
    return {
      text,
      source: {
        name: curiosity.source.name,
        url: ensureHttps(curiosity.source.url),
      },
    };
  }

  const inlineSource = text.match(INLINE_CURIOSITY_SOURCE);
  if (!inlineSource) {
    return { text };
  }

  const [, citation, url] = inlineSource;
  const publicationName = citation.split(",", 1)[0].trim();

  return {
    text: text.slice(0, inlineSource.index).trim(),
    source: {
      name: publicationName,
      url: ensureHttps(url.replace(/[.,;]+$/, "")),
    },
  };
}

interface WhatsHotItem {
  flag: string;
  type: "fundraising" | "product" | "M&A" | "expansion";
  company: string;
  description: string;
  source_url?: string;
}

interface Sponsor {
  name: string;
  url: string;
  logoUrl?: string;
}

/**
 * "console" (the default) is the Console v2 layout. DAILY_EMAIL_LAYOUT is the
 * rollback switch: "console-v1" restores the first Console layout and
 * "classic" the pre-Console one. Any other value means the default.
 */
export type DailyEmailLayout = "classic" | "console-v1" | "console";

export function resolveDailyEmailLayout(value: string | undefined): DailyEmailLayout {
  return value === "classic" || value === "console-v1" ? value : "console";
}

interface DailyNewsletterParams {
  publicationDate: string;
  news: NewsItem[];
  perspective?: string;  // Editorial lens/setup - "What Matters Today"
  curiosity: Curiosity;
  whatsHot?: WhatsHotItem[];  // Funding, M&A & Product Launches
  unsubscribeUrl: string;
  referralCode: string;
  sponsor?: Sponsor;
  layout?: DailyEmailLayout;  // Overrides DAILY_EMAIL_LAYOUT (used by previews/tests)
}

/**
 * Generate a compelling subject line from newsletter content using AI
 * Format: "🤓 [Creative title based on lead story]"
 */
export async function generateEmailSubject(news: NewsItem[]): Promise<string> {
  if (!news || news.length === 0) {
    return "🤓 Today's Payment Intelligence";
  }

  // Get the lead story, without any internal verification note in the subject.
  const leadStory = {
    ...news[0],
    title: stripInternalNotes(news[0].title),
    body: stripInternalNotes(news[0].body),
  };

  try {
    // Initialize OpenAI client
    const openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });

    // Generate a creative, clever title based on the lead story
    const completion = await openai.chat.completions.create({
      model: process.env.OPENAI_SUBJECT_MODEL ?? "gpt-6-luna",
      reasoning_effort: "none",
      messages: [
        {
          role: "system",
          content: `You are a creative email subject line writer for /thepaymentsnerd, a payments industry newsletter.
Your task is to create a clever, punchy subject line based on the lead story.

Requirements:
- Maximum 10 words (not including the emoji prefix)
- Make it clever, intriguing, or thought-provoking
- Focus on the key insight or implication, not just the headline
- Use active, punchy language
- Avoid generic business jargon
- Make readers curious to open the email

Examples of good approaches:
- Highlight a surprising angle or implication
- Use a clever turn of phrase
- Create intrigue about what's changing
- Focus on the "so what" rather than the "what"

Return ONLY the subject line text (without the emoji prefix, as that will be added automatically).`
        },
        {
          role: "user",
          content: `Create a clever ~10 word subject line for this story:

Title: ${leadStory.title}

Summary: ${leadStory.body}

Return only the subject line text, no quotes or additional formatting.`
        }
      ],
      temperature: 0.7,
      max_completion_tokens: 200,
    });

    if (completion.usage) {
      console.info("MODEL_USAGE", JSON.stringify({
        role: "email_subject",
        model: completion.model,
        input_tokens: completion.usage.prompt_tokens,
        output_tokens: completion.usage.completion_tokens,
      }));
    }

    const choice = completion.choices[0];
    const rawTitle = choice?.message?.content?.trim() ?? "";
    // If the model hit the token cap, its output is cut mid-sentence — don't ship it.
    const wasTruncated = choice?.finish_reason === "length";
    // Strip wrapping quotes / "Subject:" prefix the model sometimes adds despite instructions.
    const cleanedTitle = rawTitle
      .replace(/^subject:\s*/i, "")
      .replace(/^["'“”‘’]([\s\S]*)["'“”‘’]$/, "$1")
      .trim();

    const creativeTitle = !wasTruncated && cleanedTitle ? cleanedTitle : leadStory.title;

    return `🤓 ${creativeTitle}`;
  } catch (error) {
    console.error("Error generating creative email subject:", error);
    return `🤓 ${leadStory.title}`;
  }
}

export async function generateDailyNewsletterEmail({
  publicationDate,
  news,
  perspective,
  curiosity,
  whatsHot,
  unsubscribeUrl,
  referralCode,
  sponsor,
  layout,
}: DailyNewsletterParams): Promise<string> {
  const cleanPerspective = perspective ? stripInternalNotes(perspective) : perspective;
  const cleanNews = news.map((item) => ({
    ...item,
    title: stripInternalNotes(item.title),
    body: stripInternalNotes(item.body),
  }));
  const cleanCuriosity = {
    ...curiosity,
    text: stripInternalNotes(curiosity.text),
  };
  const cleanWhatsHot = whatsHot
    ?.map((item) => ({ ...item, description: stripInternalNotes(item.description) }))
    .filter((item) => item.description.trim().length > 0);

  const formattedDate = new Date(`${publicationDate}T00:00:00`).toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  // Ensure sources have https
  const processedNews = cleanNews.map((item, index) => {
    // Debug logging
    if (typeof item.source !== 'object' || !item.source) {
      console.error(`Invalid source at news item ${index}:`, item.source);
      throw new Error(`News item ${index} has invalid source format. Expected object with name and url, got: ${typeof item.source}`);
    }
    if (typeof item.source.url !== 'string') {
      console.error(`Invalid source.url at news item ${index}:`, item.source);
      throw new Error(`News item ${index} has invalid source.url. Expected string, got: ${typeof item.source.url}`);
    }

    return {
      ...item,
      source: {
        name: item.source.name,
        url: ensureHttps(item.source.url),
      },
    };
  });

  const processedCuriosity = normalizeCuriosity(cleanCuriosity);

  // Render React Email component to HTML string. Callers may force a layout.
  const chosen = layout ?? resolveDailyEmailLayout(process.env.DAILY_EMAIL_LAYOUT);
  const props = {
    formattedDate,
    perspective: cleanPerspective,
    news: processedNews,
    curiosity: processedCuriosity,
    whatsHot: cleanWhatsHot,
    unsubscribeUrl,
    referralCode,
    sponsor,
  };
  const extras =
    chosen === "console" ? await loadDailyEmailTrendExtras(processedNews, publicationDate) : null;
  const element =
    chosen === "classic"
      ? DailyNewsletter(props)
      : chosen === "console-v1"
        ? DailyNewsletterConsole(props)
        : DailyNewsletterConsoleV2({
            ...props,
            publicationDate,
            storyTrends: extras?.storyTrends,
            comingUp: extras?.comingUp,
          });
  const html = await render(element);

  return html;
}
