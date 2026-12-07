import { pick, type Rng } from "./generators";

// every word in the pool that contains this bigram
export function wordsWith(gram: string, pool: readonly string[]): string[] {
  return pool.filter((w) => w.includes(gram));
}

// builds a drill that cycles through the target bigrams so each one gets the same number of reps,
// each word is a random pool word containing the current target, never the same word twice in a row
export function buildDrill(targets: readonly string[], pool: readonly string[], count: number, rng: Rng): string {
  const usable = targets.map((t) => wordsWith(t, pool)).filter((ws) => ws.length > 0);
  if (usable.length === 0) return Array.from({ length: count }, () => pick(pool, rng)).join(" ");

  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const candidates = usable[i % usable.length] ?? [];
    let word = pick(candidates, rng);
    if (word === out[out.length - 1] && candidates.length > 1) word = pick(candidates.filter((w) => w !== word), rng);
    out.push(word);
  }
  return out.join(" ");
}
