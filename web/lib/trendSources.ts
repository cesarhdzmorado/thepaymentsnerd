/**
 * Reads the tracked themes and milestone calendar from the Python project.
 * Kept free of Next.js and Supabase so email rendering and tests can load them.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseTrends, type TrendDefinition } from "@/lib/trends";

async function readSource(file: string): Promise<string> {
  try {
    return await readFile(file, "utf-8");
  } catch (error) {
    console.error(`Trend source unavailable: ${file}`, error);
    return "";
  }
}

/** The tracked themes. Empty, never a throw, when ai/config.yml cannot be used. */
export async function loadTrends(): Promise<TrendDefinition[]> {
  const [config, calendar] = await Promise.all([
    readSource(path.join(process.cwd(), "../ai/config.yml")),
    readSource(path.join(process.cwd(), "../ai/calendar.yml")),
  ]);
  return parseTrends(config, calendar);
}
