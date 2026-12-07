import { describe, expect, it } from "vitest";
import { drillWords } from "../data/drillWords";
import type { Rng } from "./generators";
import { toSaved } from "./history";
import {
  analyze,
  newExperiment,
  nextStep,
  parseExperiment,
  PLAN,
  recordStep,
  seededRng,
  splitPool,
  textForStep,
  type Experiment,
} from "./experiment";
import { replay, type InputEvent } from "./session";

// a fake typist where every bigram has its own error chance, and drilling can lower it
interface Typist {
  errorOf: (gram: string) => number;
  practice: (gram: string) => void;
}

function makeTypist(weak: readonly string[], learns: boolean): Typist {
  const err = new Map<string, number>(weak.map((g) => [g, 0.3]));
  return {
    errorOf: (g) => err.get(g) ?? 0.02,
    practice: (g) => {
      const cur = err.get(g);
      if (learns && cur !== undefined) err.set(g, cur * 0.97);
    },
  };
}

function typeText(text: string, typist: Typist, rng: Rng, drilling: boolean): InputEvent[] {
  const events: InputEvent[] = [];
  let t = 0;
  Array.from(text).forEach((ch, i) => {
    const gram = (text[i - 1] ?? "") + ch;
    t += 150;
    if (rng() < typist.errorOf(gram)) {
      events.push({ kind: "insert", text: "#", t });
      events.push({ kind: "backspace", t: (t += 150) });
      t += 150;
    }
    events.push({ kind: "insert", text: ch, t });
    if (drilling) typist.practice(gram);
  });
  return events;
}

function runExperiment(typist: Typist, seed: number): Experiment {
  const rng = seededRng(seed);
  let exp = newExperiment();
  for (let step = nextStep(exp); step !== null; step = nextStep(exp)) {
    const text = textForStep(exp, step, drillWords, rng);
    const s = replay(text, typeText(text, typist, rng, step === "drill"));
    exp = recordStep(exp, toSaved(s, "experiment", 0, s.finishedAt ?? 0), drillWords, rng);
  }
  return exp;
}

const WEAK = ["th", "he", "in", "er", "an", "re", "on", "at", "en", "nd"];

describe("experiment plan", () => {
  it("runs calibration, baseline probes, then drill blocks", () => {
    expect(PLAN.slice(0, 5)).toEqual(["calibrate", "calibrate", "calibrate", "probe", "probe"]);
    expect(PLAN.filter((s) => s === "drill")).toHaveLength(15);
    expect(PLAN.at(-1)).toBe("probe");
  });

  it("picks two equal groups of weak bigrams after calibration", () => {
    const exp = runExperiment(makeTypist(WEAK, true), 1);
    expect(exp.trained).toHaveLength(5);
    expect(exp.control).toHaveLength(5);
    expect(exp.trained.filter((g) => exp.control.includes(g))).toEqual([]);
    expect([...exp.trained, ...exp.control].filter((g) => WEAK.includes(g)).length).toBeGreaterThanOrEqual(6);
  });

  it("keeps drill words and probe words apart", () => {
    const { drillPool, probePool } = splitPool(drillWords);
    expect(drillPool.filter((w) => probePool.includes(w))).toEqual([]);
  });

  it("never drills a control bigram", () => {
    const rng = seededRng(5);
    const exp = { ...newExperiment(), trained: ["th", "qu"], control: ["he", "in"] };
    const text = textForStep(exp, "drill", drillWords, rng);
    expect(text.includes("he") || text.includes("in")).toBe(false);
  });

  it("stops after the last step", () => {
    const exp = runExperiment(makeTypist(WEAK, false), 2);
    expect(nextStep(exp)).toBeNull();
    expect(exp.sessions).toHaveLength(PLAN.length);
  });
});

describe("analyze", () => {
  it("finds a real effect when drilling actually helps", () => {
    const result = analyze(runExperiment(makeTypist(WEAK, true), 3), seededRng(9));
    expect(result).not.toBeNull();
    expect(result?.errorEffect ?? 0).toBeLessThan(-0.08);
    expect(result?.errorEffectCI[1] ?? 0).toBeLessThan(0);
  });

  it("finds no effect when drilling does nothing", () => {
    const result = analyze(runExperiment(makeTypist(WEAK, false), 4), seededRng(9));
    const [lo, hi] = result?.errorEffectCI ?? [1, 1];
    expect(lo).toBeLessThan(0);
    expect(hi).toBeGreaterThan(0);
  });

  it("waits until there are enough probes", () => {
    expect(analyze(newExperiment(), seededRng(1))).toBeNull();
  });

  it("gives the same interval for the same data", () => {
    const exp = runExperiment(makeTypist(WEAK, true), 6);
    expect(analyze(exp, seededRng(1))).toEqual(analyze(exp, seededRng(1)));
  });
});

describe("parseExperiment", () => {
  it("starts fresh on missing or broken data", () => {
    expect(parseExperiment(null)).toEqual(newExperiment());
    expect(parseExperiment("{bad")).toEqual(newExperiment());
  });
  it("loads a saved experiment", () => {
    const exp = { ...newExperiment(), trained: ["th"], control: ["he"] };
    expect(parseExperiment(JSON.stringify(exp))).toEqual(exp);
  });
});
