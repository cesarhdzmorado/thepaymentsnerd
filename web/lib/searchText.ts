/** Text helpers shared by the archive search engine and the ⌘K palette. Client-safe. */

export const MIN_QUERY_LENGTH = 2;
export const MAX_QUERY_LENGTH = 80;
const MAX_QUERY_TERMS = 8;

/** Lower case, no diacritics. Length can change: use `foldWithOrigins` for offsets. */
export function foldText(value: string): string {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/** Text as lower-case words separated by single spaces: "U.S. bank’s e-money" -> "us bank e money". */
export function tokenize(value: string): string {
  return foldText(value.replace(/\b(?:\p{L}\.){2,}/gu, (match) => match.replace(/\./g, "")))
    .replace(/['\u2019]s\b/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** One canonical spelling per query, so equivalent queries share a cache entry. */
export function normalizeQuery(value: string): string {
  return tokenize(value.slice(0, MAX_QUERY_LENGTH));
}

export function queryTerms(value: string): string[] {
  return [...new Set(normalizeQuery(value).split(" ").filter(Boolean))].slice(0, MAX_QUERY_TERMS);
}

export interface TextPart {
  text: string;
  hit: boolean;
}

/**
 * `foldText` with the way back: `origin[i]` is the offset in `text` of the
 * character that produced `folded[i]`, and the last entry is `text.length`.
 */
export function foldWithOrigins(text: string): { folded: string; origin: number[] } {
  let folded = "";
  const origin: number[] = [];
  let offset = 0;
  for (const char of text) {
    const plain = foldText(char);
    for (let i = 0; i < plain.length; i += 1) origin.push(offset);
    folded += plain;
    offset += char.length;
  }
  origin.push(text.length);
  return { folded, origin };
}

/** Split `text` into plain and highlighted runs. Hits start at a word boundary. */
export function highlightParts(text: string, query: string): TextPart[] {
  const terms = queryTerms(query);
  if (!text || terms.length === 0) return text ? [{ text, hit: false }] : [];

  const { folded, origin } = foldWithOrigins(text);
  const marked = new Array<boolean>(text.length).fill(false);
  for (const term of terms) {
    for (let at = folded.indexOf(term); at !== -1; at = folded.indexOf(term, at + 1)) {
      if (at > 0 && /[\p{L}\p{N}]/u.test(folded[at - 1])) continue;
      marked.fill(true, origin[at], Math.max(origin[at + term.length], origin[at] + 1));
    }
  }

  const parts: TextPart[] = [];
  for (let i = 0; i < text.length; i += 1) {
    const last = parts[parts.length - 1];
    if (last && last.hit === marked[i]) last.text += text[i];
    else parts.push({ text: text[i], hit: marked[i] });
  }
  return parts;
}
