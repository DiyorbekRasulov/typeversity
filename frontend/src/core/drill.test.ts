import { describe, expect, it } from "vitest";
import { buildDrill, wordsWith } from "./drill";
import { seededRng } from "./experiment";

const pool = ["the", "then", "other", "quiz", "quick", "jazz", "apple"];

describe("buildDrill", () => {
  it("only uses words containing a target", () => {
    const words = buildDrill(["th", "qu"], pool, 20, seededRng(1)).split(" ");
    expect(words).toHaveLength(20);
    expect(words.every((w) => w.includes("th") || w.includes("qu"))).toBe(true);
  });

  it("gives each target the same number of reps", () => {
    const words = buildDrill(["th", "qu"], pool, 20, seededRng(2)).split(" ");
    expect(words.filter((w) => w.includes("qu"))).toHaveLength(10);
  });

  it("does not repeat a word back to back when it has a choice", () => {
    const words = buildDrill(["th"], pool, 30, seededRng(3)).split(" ");
    expect(words.some((w, i) => w === words[i - 1])).toBe(false);
  });

  it("falls back to random words when no target has a word", () => {
    expect(buildDrill(["xx"], pool, 5, seededRng(4)).split(" ")).toHaveLength(5);
  });

  it("finds words by bigram", () => {
    expect(wordsWith("zz", pool)).toEqual(["jazz"]);
  });
});
