import { describe, expect, it } from "vitest";
import { replay, type InputEvent } from "./session";
import { keyStats } from "./stats";
import { ERROR_PENALTY_MS, isDrillable, rankWeakness } from "./weakness";

const typeAt = (text: string, gaps: number[]): InputEvent[] => {
  let t = 0;
  return Array.from(text, (c, i) => ({ kind: "insert", text: c, t: (t += gaps[i] ?? 100) }));
};

describe("rankWeakness", () => {
  it("puts slow keys first", () => {
    const s = replay("abc", typeAt("abc", [100, 100, 400]));
    const ranked = rankWeakness(keyStats([s]).bigrams);
    expect(ranked[0]?.gram).toBe("bc");
  });

  it("prices an error at the penalty", () => {
    // all attempts at the same latency, one bigram always wrong
    const sessions = Array.from({ length: 20 }, () => replay("abxd", typeAt("abyd", [100, 100, 100, 100])));
    const ranked = rankWeakness(keyStats(sessions).bigrams);
    expect(ranked[0]?.gram).toBe("bx");
    expect(ranked[0]?.cost ?? 0).toBeGreaterThan(ERROR_PENALTY_MS * 0.5);
  });

  it("does not let a single unlucky attempt top the list", () => {
    const many = Array.from({ length: 20 }, () => replay("ab cd", typeAt("ab cd", [100, 600, 100, 100, 100])));
    const once = replay("ef", typeAt("eX", [100, 100]));
    const ranked = rankWeakness(keyStats([...many, once]).bigrams, isDrillable);
    expect(ranked[0]?.gram).toBe("ab");
  });

  it("only drills letter pairs", () => {
    expect(isDrillable("th")).toBe(true);
    expect(isDrillable("e ")).toBe(false);
    expect(isDrillable("T1")).toBe(false);
  });
});
