/**
 * Strip internal verification notes from reader-facing newsletter copy.
 *
 * The pattern matches ai/src/tools.py (`strip_internal_notes`). It removes
 * pipeline notes such as "feed-only verification" and leaves product language
 * such as "caller verification" in place. Copy with no internal note is
 * returned unchanged.
 */

const CLAUSE_SPLIT = /\s*;\s*|(?<=[.!?])\s+/g;

const INTERNAL_NOTE =
  /(?:feed[-\s]?only\s+verification|primary[-\s]?source\s+verification|\b(?:require|requires|requiring|required)\b(?:\s+\S+){0,6}\s+verification\b|\b(?:remain|remains|remained)\s+un(?:verified|confirmed)\b|\bcompletion\s+un(?:verified|confirmed)\b|\bcould\s+not\s+be\s+(?:fully\s+)?(?:verified|confirmed)\b|\b(?:article\s+text|source\s+material)\s+was\s+not\s+supplied\b|\bnot\s+supplied\s+for\s+verification\b|\b(?:unverified|unconfirmed)\b|\beditorial\s+note\b|\bverification\s+(?:caveat|note)\b|\bpublication\s+hold\b)/i;

function hasInternalNote(text: string): boolean {
  INTERNAL_NOTE.lastIndex = 0;
  return INTERNAL_NOTE.test(text);
}

function withoutInternalNote(clause: string): string {
  const text = clause.trim();
  if (!text || !hasInternalNote(text)) return text;

  const withoutParens = text
    .replace(/\s*\([^()]*\)/g, (match) => (hasInternalNote(match) ? "" : match))
    .trim();
  if (withoutParens && !hasInternalNote(withoutParens)) return withoutParens;

  const comma = withoutParens.lastIndexOf(",");
  if (comma !== -1) {
    const head = withoutParens.slice(0, comma).trim();
    const tail = withoutParens.slice(comma + 1);
    if (head && !hasInternalNote(head) && hasInternalNote(tail)) return head;
  }
  return "";
}

export function stripInternalNotes(text: string): string {
  if (!text || !hasInternalNote(text)) return text;

  const raw = text.trim();
  const clauseSplit = new RegExp(CLAUSE_SPLIT.source, "g");
  const chunks = raw.split(clauseSplit);
  const separators = raw.match(new RegExp(CLAUSE_SPLIT.source, "g")) ?? [];
  const kept: string[] = [];
  const sepsBefore: string[] = [];

  chunks.forEach((chunk, index) => {
    const cleaned = withoutInternalNote(chunk);
    if (!cleaned) return;
    if (kept.length > 0) {
      const separator = separators[index - 1] ?? " ";
      sepsBefore.push(separator.includes(";") ? "; " : " ");
    }
    kept.push(cleaned);
  });

  if (kept.length === 0) return "";

  let rebuilt = kept[0];
  for (let index = 1; index < kept.length; index += 1) {
    const separator = sepsBefore[index - 1] ?? " ";
    if (separator === " " && !/[.!?]$/.test(rebuilt)) rebuilt += ".";
    rebuilt += separator + kept[index];
  }

  rebuilt = rebuilt.replace(/\s+/g, " ").replace(/\s+([,.;:!?])/g, "$1").replace(/^[\s;]+|[\s;]+$/g, "");
  if (rebuilt && !/[.!?]$/.test(rebuilt)) rebuilt += ".";
  return rebuilt;
}

type StoryCopy = { title?: string; body?: string };
type CuriosityCopy = { text?: string };
type HotCopy = { description?: string };

export function sanitizeNewsletterContent<
  T extends {
    news?: StoryCopy[];
    perspective?: string;
    curiosity?: CuriosityCopy | string;
    whats_hot?: HotCopy[];
  },
>(content: T): T {
  const news = content.news?.map((story) => ({
    ...story,
    title: stripInternalNotes(story.title ?? ""),
    body: stripInternalNotes(story.body ?? ""),
  }));

  const perspective =
    typeof content.perspective === "string" ? stripInternalNotes(content.perspective) : content.perspective;

  let curiosity = content.curiosity;
  if (typeof curiosity === "string") {
    curiosity = stripInternalNotes(curiosity) as T["curiosity"];
  } else if (curiosity && typeof curiosity.text === "string") {
    curiosity = { ...curiosity, text: stripInternalNotes(curiosity.text) };
  }

  const whatsHot = content.whats_hot
    ?.map((item) => ({
      ...item,
      description: stripInternalNotes(item.description ?? ""),
    }))
    .filter((item) => item.description.trim().length > 0);

  return {
    ...content,
    ...(news ? { news } : {}),
    ...(typeof perspective === "string" ? { perspective } : {}),
    ...(curiosity !== undefined ? { curiosity } : {}),
    ...(whatsHot ? { whats_hot: whatsHot } : {}),
  };
}
