import { codeSnippets, type Language } from "../data/codeSnippets";
import { csDefinitions, type Definition } from "../data/csDefinitions";
import { wordList } from "../data/wordList";

// rng is passed in so tests can make the picks predictable
export type Rng = () => number;

export function pick<T>(items: readonly T[], rng: Rng = Math.random): T {
  const item = items[Math.floor(rng() * items.length)];
  if (item === undefined) throw new Error("cant pick from an empty list");
  return item;
}

export function generateWords(count = 50, rng: Rng = Math.random, pool: readonly string[] = wordList): string {
  return Array.from({ length: count }, () => pick(pool, rng)).join(" ");
}

export function generateCodeSnippet(language: Language | "any" = "any", rng: Rng = Math.random): string {
  const pool = language === "any" ? codeSnippets : codeSnippets.filter((s) => s.language === language);
  return pick(pool, rng).code;
}

export function generateDefinition(rng: Rng = Math.random): Definition {
  return pick(csDefinitions, rng);
}
