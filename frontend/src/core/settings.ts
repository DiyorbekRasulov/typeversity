import { parseExperiment, type Experiment } from "./experiment";
import { HISTORY_LIMIT, parseHistory, type SavedSession } from "./history";
import { mergeResults, parseResults, toResult, type Result } from "./results";

export type TextSize = "s" | "m" | "l";
export const TEXT_SIZES: readonly TextSize[] = ["s", "m", "l"];

export type Theme = "terminal" | "midnight" | "espresso" | "paper" | "sakura";
export const THEMES: readonly Theme[] = ["terminal", "midnight", "espresso", "paper", "sakura"];

export interface Settings {
  name: string;
  textSize: TextSize;
  theme: Theme;
}

export const DEFAULT_SETTINGS: Settings = { name: "guest", textSize: "m", theme: "terminal" };

// the name shows up in a fake shell prompt, so it gets the same rules as a unix username
export function cleanName(input: string): string {
  const name = input.trim().toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 16);
  return name === "" ? DEFAULT_SETTINGS.name : name;
}

export function parseSettings(raw: string | null): Settings {
  if (!raw) return DEFAULT_SETTINGS;
  try {
    const o = JSON.parse(raw) as Partial<Record<keyof Settings, unknown>>;
    return {
      name: typeof o.name === "string" ? cleanName(o.name) : DEFAULT_SETTINGS.name,
      textSize: TEXT_SIZES.find((s) => s === o.textSize) ?? DEFAULT_SETTINGS.textSize,
      theme: THEMES.find((t) => t === o.theme) ?? DEFAULT_SETTINGS.theme,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export interface ImportResult {
  history: SavedSession[];
  results: Result[];
  experiment: Experiment;
  added: number;
}

// reads an export file and merges it into what this browser already has
// the same test can show up in both, so tests are matched by when they happened and what the text was
export function mergeImport(
  raw: string,
  history: readonly SavedSession[],
  results: readonly Result[],
  experiment: Experiment,
): ImportResult | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null) return null;
  const o = data as { history?: unknown; results?: unknown; experiment?: unknown };
  if (!Array.isArray(o.history)) return null;

  const incoming = parseHistory(JSON.stringify(o.history));
  const seen = new Set(history.map((s) => `${s.at}|${s.target}`));
  const fresh = incoming.filter((s) => !seen.has(`${s.at}|${s.target}`));
  const merged = [...history, ...fresh].sort((a, b) => a.at - b.at).slice(-HISTORY_LIMIT);

  // exports from before results existed only have history, so both get counted
  const theirResults = mergeResults(parseResults(JSON.stringify(o.results ?? null)), incoming.map(toResult));
  const allResults = mergeResults(results, theirResults);

  // experiments cant be merged session by session, so keep whichever one got further
  const theirs = parseExperiment(JSON.stringify(o.experiment ?? null));
  const keep = theirs.sessions.length > experiment.sessions.length ? theirs : experiment;

  return { history: merged, results: allResults, experiment: keep, added: allResults.length - results.length };
}
