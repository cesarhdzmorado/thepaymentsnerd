// Turns the free-text "did you know" fact into the parts the fact card shows:
// a year, a country, a one-sentence hook, the "why it still matters" rest and
// the citation. Every part is optional: when the text does not fit the shape
// (no year, one sentence), the card falls back to plain text, never to a
// wrong or broken value.

export interface FactSource {
  name: string;
  url?: string;
}

export interface CuriosityFact {
  /** "1886" or "1970s"; null when the text names no year. */
  year: string | null;
  /** True when the year is a decade ("1970s"), so "years ago" is approximate. */
  decade: boolean;
  /** Whole years between the year and `now`; null when unknown or not in the past. */
  yearsAgo: number | null;
  country: { code: string; name: string } | null;
  hook: string;
  why: string;
  citation: FactSource | null;
}

// Longer names first so "United States" wins over "States"-like fragments.
const COUNTRIES: Array<[RegExp, string, string]> = [
  [/\bUnited States\b|\bU\.S\.(?:A\.)?(?=\s|,|$)|\bUSA\b|\bUS\b/, "US", "united states"],
  [/\bUnited Kingdom\b|\bU\.K\.(?=\s|,|$)|\bUK\b|\bBritain\b|\bBritish\b|\bEngland\b|\bScotland\b/, "GB", "united kingdom"],
  [/\bJapan(?:ese)?\b/, "JP", "japan"],
  [/\bFrance\b|\bFrench\b/, "FR", "france"],
  [/\bGerman(?:y)?\b/, "DE", "germany"],
  [/\bChin(?:a|ese)\b/, "CN", "china"],
  [/\bIndia(?:n)?\b/, "IN", "india"],
  [/\bBrazil(?:ian)?\b/, "BR", "brazil"],
  [/\bSwed(?:en|ish)\b/, "SE", "sweden"],
  [/\bKenya(?:n)?\b/, "KE", "kenya"],
  [/\bItaly\b/, "IT", "italy"],
  [/\bSpain\b/, "ES", "spain"],
  [/\bNetherlands\b/, "NL", "netherlands"],
  [/\bCanada\b/, "CA", "canada"],
  [/\bAustralia\b/, "AU", "australia"],
  [/\bSingapore\b/, "SG", "singapore"],
  [/\bSwitzerland\b/, "CH", "switzerland"],
  [/\bMexico\b/, "MX", "mexico"],
  [/\bNigeria\b/, "NG", "nigeria"],
  [/\bSouth Korea\b|\bKorean?\b/, "KR", "south korea"],
  [/\bHong Kong\b/, "HK", "hong kong"],
  [/\bNorway\b/, "NO", "norway"],
  [/\bDenmark\b/, "DK", "denmark"],
  [/\bFinland\b/, "FI", "finland"],
  [/\bIreland\b/, "IE", "ireland"],
  [/\bPoland\b/, "PL", "poland"],
];

const YEAR = /\b(1[5-9]\d\d|20\d\d)(s)?\b/;
const SOURCE_TAIL = /\s*Source:\s*(.+)$/i;
const ABBREVIATION = /\b(?:[A-Za-z]\.){2,}/g;
const PLACEHOLDER = "\u2024"; // one-dot leader: stands in for "." inside "U.S."
const LEADING_YEAR = (year: string) =>
  new RegExp(`^(?:In|By|Back in|During)\\s+(?:the\\s+)?${year},?\\s*`, "i");

function splitCitation(tail: string): FactSource {
  const [name, url] = tail.trim().split(/\s+[—–-]\s+(?=https?:)/);
  const cleanName = name.replace(/[.\s]+$/, "").trim();
  const cleanUrl = url?.trim().replace(/[.,;]+$/, "");
  return cleanUrl ? { name: cleanName, url: cleanUrl } : { name: cleanName };
}

function splitSentences(text: string): string[] {
  const protectedText = text.replace(ABBREVIATION, (m) => m.replace(/\./g, PLACEHOLDER));
  const parts = protectedText.match(/[^.!?]+[.!?]+(?:["”’)]+)?(?:\s+|$)/g);
  const sentences = parts && parts.join("").length >= protectedText.trim().length - 1
    ? parts
    : [protectedText];
  return sentences
    .map((s) => s.split(PLACEHOLDER).join(".").trim())
    .filter(Boolean);
}

function findCountry(text: string): CuriosityFact["country"] {
  let best: { index: number; code: string; name: string } | null = null;
  for (const [pattern, code, name] of COUNTRIES) {
    const match = pattern.exec(text);
    if (match && (!best || match.index < best.index)) {
      best = { index: match.index, code, name };
    }
  }
  return best ? { code: best.code, name: best.name } : null;
}

export function parseCuriosityFact(
  text: string,
  source?: FactSource | null,
  now: Date = new Date(),
): CuriosityFact {
  let body = (text ?? "").trim();
  let citation: FactSource | null = source?.name ? { ...source } : null;

  const tail = body.match(SOURCE_TAIL);
  if (tail && tail.index !== undefined) {
    body = body.slice(0, tail.index).trim();
    const inline = splitCitation(tail[1]);
    citation = citation
      ? { name: citation.name, url: citation.url ?? inline.url }
      : inline;
  }

  const yearMatch = body.match(YEAR);
  const year = yearMatch ? yearMatch[1] + (yearMatch[2] ?? "") : null;
  const decade = Boolean(yearMatch?.[2]);
  const elapsed = yearMatch ? now.getUTCFullYear() - Number(yearMatch[1]) : null;
  const yearsAgo = elapsed !== null && elapsed > 0 ? elapsed : null;

  const sentences = splitSentences(body);
  let hook = sentences[0] ?? "";
  const why = sentences.slice(1).join(" ");

  if (year) {
    const stripped = hook.replace(LEADING_YEAR(year), "");
    if (stripped !== hook && stripped.length > 0) {
      hook = stripped.charAt(0).toUpperCase() + stripped.slice(1);
    }
  }

  return {
    year,
    decade,
    yearsAgo,
    country: findCountry(body),
    hook,
    why,
    citation,
  };
}
