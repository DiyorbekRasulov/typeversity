import type { Keystroke, Session } from "./session";

export interface SessionStats {
  wpm: number;
  rawWpm: number;
  accuracy: number; // 0 to 1, counts mistakes even if you fixed them later
  correctChars: number;
  errors: number;
  elapsedMs: number;
}

export function elapsedMs(s: Session, now: number): number {
  if (s.startedAt === null) return 0;
  return Math.max((s.finishedAt ?? now) - s.startedAt, 0);
}

// standard definition, a word is five characters
export function wpmFrom(chars: number, ms: number): number {
  if (ms <= 0) return 0;
  return chars / 5 / (ms / 60000);
}

export function correctCharCount(s: Session): number {
  let count = 0;
  s.typed.forEach((ch, i) => {
    if (ch === s.target[i]) count++;
  });
  return count;
}

export function sessionStats(s: Session, now: number = s.finishedAt ?? 0): SessionStats {
  const ms = elapsedMs(s, now);
  const correctChars = correctCharCount(s);
  const total = s.keystrokes.length;
  const errors = s.keystrokes.filter((k) => !k.correct).length;
  return {
    wpm: wpmFrom(correctChars, ms),
    rawWpm: wpmFrom(total, ms),
    accuracy: total === 0 ? 1 : (total - errors) / total,
    correctChars,
    errors,
    elapsedMs: ms,
  };
}

export interface WpmSample {
  second: number;
  wpm: number;
}

// one point per second for the results graph
export function wpmSample(s: Session, now: number): WpmSample {
  const ms = elapsedMs(s, now);
  return { second: Math.round(ms / 1000), wpm: Math.round(wpmFrom(correctCharCount(s), ms)) };
}

export interface KeyStat {
  attempts: number;
  errors: number;
  latencySum: number;
  latencyCount: number;
}

export type StatTable = Map<string, KeyStat>;

function bump(table: StatTable, key: string, correct: boolean, latency: number | null): void {
  const cur = table.get(key) ?? { attempts: 0, errors: 0, latencySum: 0, latencyCount: 0 };
  cur.attempts++;
  if (!correct) cur.errors++;
  if (latency !== null) {
    cur.latencySum += latency;
    cur.latencyCount++;
  }
  table.set(key, cur);
}

// latency only counts when the previous keystroke was the correct char right before this one,
// otherwise the gap includes time spent noticing and fixing a mistake
function latencyOf(prev: Keystroke | undefined, k: Keystroke): number | null {
  if (!prev || !prev.correct || !k.correct || prev.index !== k.index - 1) return null;
  const gap = k.t - prev.t;
  return gap > 0 && gap < 2000 ? gap : null; // long pauses arent about the key
}

export function keyStats(sessions: readonly Session[]): { keys: StatTable; bigrams: StatTable } {
  const keys: StatTable = new Map();
  const bigrams: StatTable = new Map();
  for (const s of sessions) {
    s.keystrokes.forEach((k, i) => {
      const latency = latencyOf(s.keystrokes[i - 1], k);
      bump(keys, k.expected, k.correct, latency);
      const before = s.target[k.index - 1];
      if (before !== undefined) bump(bigrams, before + k.expected, k.correct, latency);
    });
  }
  return { keys, bigrams };
}

export function errorRate(stat: KeyStat): number {
  return stat.attempts === 0 ? 0 : stat.errors / stat.attempts;
}

export function meanLatency(stat: KeyStat): number | null {
  return stat.latencyCount === 0 ? null : stat.latencySum / stat.latencyCount;
}
