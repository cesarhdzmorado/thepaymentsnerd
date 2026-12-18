// Helpers for the "what's hot" deals: country codes instead of flag emoji
// (Windows renders flags as two letters anyway) and the headline amount.

import { getRegionForFlag, REGION_INFO } from "./regions";

const REGIONAL_INDICATOR_A = 0x1f1e6;

/** "🇬🇧" -> "GB". Anything that is not a two-letter flag becomes "··". */
export function flagToCode(flag: string | undefined | null): string {
  const points = Array.from(flag ?? "").map((c) => c.codePointAt(0) ?? 0);
  if (
    points.length === 2 &&
    points.every((p) => p >= REGIONAL_INDICATOR_A && p < REGIONAL_INDICATOR_A + 26)
  ) {
    return points.map((p) => String.fromCharCode(p - REGIONAL_INDICATOR_A + 65)).join("");
  }
  return "··";
}

/** First currency amount in the text, shortened: "£38.6 million" -> "£38.6m". */
export function dealAmount(description: string | undefined | null): string | null {
  const match = (description ?? "").match(
    /[£$€¥]\s?\d[\d.,]*(?:\s?(?:million|billion|bn|m|k)\b)?/i,
  );
  if (!match) return null;
  return match[0]
    .replace(/[.,]$/, "")
    .replace(/\s?billion$/i, "bn")
    .replace(/\s?million$/i, "m")
    .replace(/\s(?=(bn|m|k)$)/i, "");
}

/** Distinct region names for a set of deals, in first-seen order. */
export function dealRegions(flags: string[]): string[] {
  const names = flags.map((flag) => REGION_INFO[getRegionForFlag(flag)].name.toLowerCase());
  return Array.from(new Set(names));
}
