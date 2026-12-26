import type { SavedSession } from "./history";

// one short row per finished test, kept forever
// history holds every keystroke so it has to be capped, this is small enough that thousands of tests fit
export interface Result {
  at: number; // wall clock time, ms since epoch
  mode: string;
  wpm: number;
  accuracy: number;
  ms: number; // time spent typing
}

export function toResult(s: SavedSession): Result {
  return { at: s.at, mode: s.mode, wpm: s.wpm, accuracy: s.accuracy, ms: s.keys[s.keys.length - 1]?.[0] ?? 0 };
}

function isResult(x: unknown): x is Result {
  if (typeof x !== "object" || x === null) return false;
  const o = x as Record<string, unknown>;
  return typeof o.mode === "string" && [o.at, o.wpm, o.accuracy, o.ms].every((n) => Number.isFinite(n));
}

export function parseResults(raw: string | null): Result[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    return Array.isArray(data) ? data.filter(isResult) : [];
  } catch {
    return [];
  }
}

// two tests cant finish at the same millisecond, so the time is enough to spot the same test twice
export function mergeResults(a: readonly Result[], b: readonly Result[]): Result[] {
  const byTime = new Map([...b, ...a].map((r) => [r.at, r]));
  return [...byTime.values()].sort((x, y) => x.at - y.at);
}

export interface Summary {
  label: string;
  tests: number;
  wpm: number; // average
  best: number;
  accuracy: number; // average
  ms: number; // total time spent typing
}

function summarize(label: string, results: readonly Result[], from: number): Summary {
  const rows = results.filter((r) => r.at >= from);
  const sum = (value: (r: Result) => number): number => rows.reduce((total, r) => total + value(r), 0);
  const n = Math.max(rows.length, 1);
  return {
    label,
    tests: rows.length,
    wpm: sum((r) => r.wpm) / n,
    best: rows.reduce((top, r) => Math.max(top, r.wpm), 0),
    accuracy: sum((r) => r.accuracy) / n,
    ms: sum((r) => r.ms),
  };
}

// calendar periods in your own time zone, so today starts at midnight and weeks start on sunday
export function progress(results: readonly Result[], now: Date): Summary[] {
  const [y, m, d] = [now.getFullYear(), now.getMonth(), now.getDate()];
  return [
    summarize("today", results, new Date(y, m, d).getTime()),
    summarize("this week", results, new Date(y, m, d - now.getDay()).getTime()),
    summarize("this month", results, new Date(y, m, 1).getTime()),
    summarize("this year", results, new Date(y, 0, 1).getTime()),
    summarize("lifetime", results, -Infinity),
  ];
}

export function formatDuration(ms: number): string {
  const minutes = Math.round(ms / 60000);
  if (minutes < 1) return ms > 0 ? "<1m" : "0m";
  return minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}
