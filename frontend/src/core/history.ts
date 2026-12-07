import type { Keystroke, Session } from "./session";
import { sessionStats } from "./stats";

export type SessionTag = "calibrate" | "probe" | "drill";

// what gets saved per finished test, small enough to keep a few hundred in localStorage
// keys holds [ms since the first keystroke, index in target, char typed] so the session can be rebuilt
export interface SavedSession {
  v: 1;
  at: number; // wall clock time, ms since epoch
  mode: string;
  tag?: SessionTag;
  target: string;
  wpm: number;
  accuracy: number;
  keys: [number, number, string][];
}

export const HISTORY_LIMIT = 300;

export function toSaved(s: Session, mode: string, at: number, now: number, tag?: SessionTag): SavedSession {
  const t0 = s.keystrokes[0]?.t ?? 0;
  const stats = sessionStats(s, now);
  const saved: SavedSession = {
    v: 1,
    at,
    mode,
    target: s.target.join(""),
    wpm: Math.round(stats.wpm * 10) / 10,
    accuracy: Math.round(stats.accuracy * 1000) / 1000,
    keys: s.keystrokes.map((k) => [Math.round(k.t - t0), k.index, k.actual]),
  };
  if (tag) saved.tag = tag;
  return saved;
}

// rebuilds enough of a session for keyStats, expected and correct come back from the target
export function fromSaved(saved: SavedSession): Session {
  const target = Array.from(saved.target);
  const keystrokes: Keystroke[] = saved.keys.map(([t, index, actual]) => {
    const expected = target[index] ?? "";
    return { t, index, expected, actual, correct: actual === expected };
  });
  const last = keystrokes[keystrokes.length - 1];
  return {
    target,
    typed: [],
    keystrokes,
    startedAt: keystrokes.length > 0 ? 0 : null,
    finishedAt: last ? last.t : null,
    ignored: { paste: 0, repeat: 0 },
  };
}

function isSaved(x: unknown): x is SavedSession {
  if (typeof x !== "object" || x === null) return false;
  const o = x as Record<string, unknown>;
  return (
    o.v === 1 &&
    typeof o.at === "number" &&
    typeof o.mode === "string" &&
    typeof o.target === "string" &&
    typeof o.wpm === "number" &&
    typeof o.accuracy === "number" &&
    Array.isArray(o.keys) &&
    o.keys.every(
      (k) => Array.isArray(k) && typeof k[0] === "number" && typeof k[1] === "number" && typeof k[2] === "string",
    )
  );
}

// localStorage can hold anything, an old format or something hand edited, so bad entries get dropped
export function parseHistory(raw: string | null): SavedSession[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    return Array.isArray(data) ? data.filter(isSaved) : [];
  } catch {
    return [];
  }
}

export function appendHistory(history: readonly SavedSession[], s: SavedSession): SavedSession[] {
  return [...history, s].slice(-HISTORY_LIMIT);
}
