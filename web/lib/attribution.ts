/** Matches the cut /api/subscribe makes before it stores `source`. */
const MAX_SOURCE_LENGTH = 64;

/** ":" separates the parts of a source, so it cannot appear inside one. */
function part(value: string | null): string {
  return (value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "");
}

/**
 * The `source` stored with a subscription. A visitor from a tagged link is
 * credited to it: "x:share_story" for X, "utm:<source>:<campaign>" for the
 * rest. Without a usable utm_source the form's own source stands.
 */
export function attributedSource(params: Pick<URLSearchParams, "get">, fallback: string): string {
  const source = part(params.get("utm_source"));
  if (!source) return fallback;
  const campaign = part(params.get("utm_campaign"));
  return [...(source === "x" ? ["x"] : ["utm", source]), campaign]
    .filter(Boolean)
    .join(":")
    .slice(0, MAX_SOURCE_LENGTH)
    .replace(/[:_-]+$/, "");
}
