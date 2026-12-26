import { describe, expect, it } from "vitest";
import { toSaved } from "./history";
import { formatDuration, mergeResults, parseResults, progress, toResult, type Result } from "./results";
import { replay } from "./session";

const result = (at: Date, wpm = 60, accuracy = 0.9): Result => ({ at: at.getTime(), mode: "words", wpm, accuracy, ms: 30000 });

// a saturday
const now = new Date(2026, 11, 26, 15);

describe("progress", () => {
  it("counts each test in every period it belongs to", () => {
    const rows = [
      result(new Date(2025, 5, 1)), // last year
      result(new Date(2026, 2, 1)), // this year
      result(new Date(2026, 11, 2)), // this month
      result(new Date(2026, 11, 20, 0, 0)), // the first minute of sunday, this week
      result(new Date(2026, 11, 26, 0, 0)), // the first minute of today
    ];
    expect(progress(rows, now).map((s) => [s.label, s.tests])).toEqual([
      ["today", 1],
      ["this week", 2],
      ["this month", 3],
      ["this year", 4],
      ["lifetime", 5],
    ]);
  });

  it("averages speed and accuracy, and adds up the time", () => {
    const today = progress([result(now, 50, 0.9), result(now, 70, 1)], now)[0];
    expect(today).toEqual({ label: "today", tests: 2, wpm: 60, best: 70, accuracy: 0.95, ms: 60000 });
  });

  it("shows zeros and not NaN when nothing was typed", () => {
    expect(progress([], now)[0]).toEqual({ label: "today", tests: 0, wpm: 0, best: 0, accuracy: 0, ms: 0 });
  });
});

describe("saving results", () => {
  it("keeps the time of the last keystroke as the time spent typing", () => {
    const s = replay("ab", [{ kind: "insert", text: "a", t: 500 }, { kind: "insert", text: "b", t: 900 }]);
    expect(toResult(toSaved(s, "words", 123, 900))).toMatchObject({ at: 123, mode: "words", accuracy: 1, ms: 400 });
  });

  it("merges two computers without counting the same test twice", () => {
    const [a, b, c] = [1, 2, 3].map((t) => result(new Date(t)));
    expect(mergeResults([a, c] as Result[], [b, c] as Result[]).map((r) => r.at)).toEqual([1, 2, 3]);
  });

  it("drops broken rows", () => {
    const good = result(now);
    expect(parseResults(JSON.stringify([good, null, { ...good, wpm: "fast" }, { ...good, ms: null }]))).toEqual([good]);
    expect(parseResults("{oops")).toEqual([]);
    expect(parseResults(null)).toEqual([]);
  });
});

describe("formatDuration", () => {
  it("reads like a person would say it", () => {
    expect([0, 20000, 60000 * 5, 60000 * 135].map(formatDuration)).toEqual(["0m", "<1m", "5m", "2h 15m"]);
  });
});
