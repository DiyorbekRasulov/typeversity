import type { KeyStat, StatTable } from "./stats";

// fixing a typo means noticing it, hitting backspace and retyping, so an error costs about a second
export const ERROR_PENALTY_MS = 1000;

// how many made up attempts at your overall average get mixed into each key,
// so a key you typed twice and missed once doesnt look like your worst key
export const PRIOR_WEIGHT = 5;

export interface Weakness {
  gram: string;
  attempts: number;
  errorRate: number; // smoothed
  latency: number; // smoothed, in ms
  cost: number; // expected ms per keystroke, latency plus errors priced at ERROR_PENALTY_MS
}

function totals(table: StatTable): { errorRate: number; latency: number } {
  let attempts = 0;
  let errors = 0;
  let latencySum = 0;
  let latencyCount = 0;
  for (const s of table.values()) {
    attempts += s.attempts;
    errors += s.errors;
    latencySum += s.latencySum;
    latencyCount += s.latencyCount;
  }
  return {
    errorRate: attempts === 0 ? 0 : errors / attempts,
    latency: latencyCount === 0 ? 0 : latencySum / latencyCount,
  };
}

function weaknessOf(gram: string, s: KeyStat, prior: { errorRate: number; latency: number }): Weakness {
  const errorRate = (s.errors + PRIOR_WEIGHT * prior.errorRate) / (s.attempts + PRIOR_WEIGHT);
  const latency = (s.latencySum + PRIOR_WEIGHT * prior.latency) / (s.latencyCount + PRIOR_WEIGHT);
  return { gram, attempts: s.attempts, errorRate, latency, cost: latency + errorRate * ERROR_PENALTY_MS };
}

// every entry in the table scored, worst first
export function rankWeakness(table: StatTable, filter: (gram: string) => boolean = () => true): Weakness[] {
  const prior = totals(table);
  return [...table.entries()]
    .filter(([gram]) => filter(gram))
    .map(([gram, s]) => weaknessOf(gram, s, prior))
    .sort((a, b) => b.cost - a.cost || a.gram.localeCompare(b.gram));
}

// drills are built from words, so only pairs of lowercase letters can be targeted
export function isDrillable(gram: string): boolean {
  return /^[a-z]{2}$/.test(gram);
}
