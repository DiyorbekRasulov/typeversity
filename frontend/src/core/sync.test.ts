import { describe, expect, it } from "vitest";
import type { Result } from "./results";
import { BATCH_SIZE, uploadBatches } from "./sync";

const row = (at: number): Result => ({ at, mode: "words", wpm: 60, accuracy: 0.9, ms: 1000 });
const rows = (n: number): Result[] => Array.from({ length: n }, (_, i) => row(i + 1));

describe("uploadBatches", () => {
  it("sends only what the server doesnt have", () => {
    expect(uploadBatches(rows(4), new Set([1, 3]))).toEqual([[row(2), row(4)]]);
    expect(uploadBatches(rows(2), new Set([1, 2]))).toEqual([]);
  });

  it("splits a long history so no request is too big", () => {
    expect(uploadBatches(rows(BATCH_SIZE * 2 + 1), new Set()).map((b) => b.length)).toEqual([BATCH_SIZE, BATCH_SIZE, 1]);
  });

  it("leaves out rows the server would refuse, so they cant block the good ones", () => {
    const bad = [{ ...row(1), wpm: 2000 }, { ...row(2), accuracy: 1.2 }, { ...row(3), mode: "<b>" }, { ...row(4), ms: -1 }, row(0)];
    expect(uploadBatches([...bad, row(9)], new Set())).toEqual([[row(9)]]);
  });
});
