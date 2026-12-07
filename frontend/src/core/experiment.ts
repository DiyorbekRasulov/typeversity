import { buildDrill, wordsWith } from "./drill";
import { generateWords, type Rng } from "./generators";
import { fromSaved, type SavedSession, type SessionTag } from "./history";
import { keyStats } from "./stats";
import { isDrillable, rankWeakness } from "./weakness";

// the measurement behind the readme number
// your weakest bigrams get split into two matched groups, drills only ever train one of them,
// and probe tests that mix both groups equally show whether the trained group improved more than the untouched one

export const PLAN: readonly SessionTag[] = [
  "calibrate", "calibrate", "calibrate",
  "probe", "probe",
  "drill", "drill", "drill", "probe",
  "drill", "drill", "drill", "probe",
  "drill", "drill", "drill", "probe",
  "drill", "drill", "drill", "probe",
  "drill", "drill", "drill", "probe",
];
export const BASELINE_PROBES = 2;
export const FINAL_PROBES = 2;
export const GROUP_SIZE = 5;
export const WORDS_PER_SESSION = 30;
// probes are longer than drills because they are where the measurement comes from
export const PROBE_WORDS = 60;

// drills and probes use different words, so getting faster on the probes cant just be
// memorising the exact words you drilled, it has to carry over to the letter pair itself
export function splitPool(pool: readonly string[]): { drillPool: string[]; probePool: string[] } {
  return { drillPool: pool.filter((_, i) => i % 2 === 0), probePool: pool.filter((_, i) => i % 2 === 1) };
}

export interface Experiment {
  v: 1;
  trained: string[];
  control: string[];
  sessions: SavedSession[]; // one per finished step, in order
}

export function newExperiment(): Experiment {
  return { v: 1, trained: [], control: [], sessions: [] };
}

export function nextStep(exp: Experiment): SessionTag | null {
  return PLAN[exp.sessions.length] ?? null;
}

// takes the worst 2n bigrams from calibration and splits each neighbouring pair by coin flip,
// so both groups start out about equally weak
export function chooseGroups(calibration: readonly SavedSession[], pool: readonly string[], rng: Rng, n = GROUP_SIZE): { trained: string[]; control: string[] } {
  const { bigrams } = keyStats(calibration.map(fromSaved));
  const { drillPool, probePool } = splitPool(pool);
  const enoughWords = (g: string): boolean => wordsWith(g, drillPool).length >= 2 && wordsWith(g, probePool).length >= 2;
  const ranked = rankWeakness(bigrams, (g) => isDrillable(g) && enoughWords(g));
  const trained: string[] = [];
  const control: string[] = [];
  for (let i = 0; i + 1 < ranked.length && trained.length < n; i += 2) {
    const a = ranked[i]?.gram;
    const b = ranked[i + 1]?.gram;
    if (a === undefined || b === undefined) break;
    const flip = rng() < 0.5;
    trained.push(flip ? a : b);
    control.push(flip ? b : a);
  }
  return { trained, control };
}

export function textForStep(exp: Experiment, step: SessionTag, pool: readonly string[], rng: Rng): string {
  const { drillPool, probePool } = splitPool(pool);
  if (step === "calibrate") return generateWords(WORDS_PER_SESSION, rng, pool);
  if (step === "drill") {
    // drill words that happen to contain a control pair would quietly train it too
    const clean = drillPool.filter((w) => !exp.control.some((c) => w.includes(c)));
    return buildDrill(exp.trained, clean, WORDS_PER_SESSION, rng);
  }
  // probes interleave both groups so neither gets more reps during measurement
  const mixed = exp.trained.flatMap((t, i) => [t, exp.control[i] ?? t]);
  return buildDrill(mixed, probePool, PROBE_WORDS, rng);
}

// records a finished step, and picks the groups once calibration is done
export function recordStep(exp: Experiment, s: SavedSession, pool: readonly string[], rng: Rng): Experiment {
  const step = nextStep(exp);
  if (step === null) return exp;
  const sessions = [...exp.sessions, { ...s, tag: step }];
  const calibrated = sessions.filter((x) => x.tag === "calibrate");
  const done = step === "calibrate" && nextStep({ ...exp, sessions }) !== "calibrate";
  if (!done) return { ...exp, sessions };
  return { ...exp, sessions, ...chooseGroups(calibrated, pool, rng) };
}

// one observation per keystroke on a measured bigram
interface Obs {
  error: number; // 1 or 0
  latency: number | null;
}

function observations(sessions: readonly SavedSession[], grams: readonly string[]): Obs[] {
  const set = new Set(grams);
  const out: Obs[] = [];
  for (const saved of sessions) {
    const s = fromSaved(saved);
    s.keystrokes.forEach((k, i) => {
      const gram = (s.target[k.index - 1] ?? "") + k.expected;
      if (!set.has(gram)) return;
      const prev = s.keystrokes[i - 1];
      const clean = prev !== undefined && prev.correct && k.correct && prev.index === k.index - 1;
      const gap = prev ? k.t - prev.t : 0;
      out.push({ error: k.correct ? 0 : 1, latency: clean && gap > 0 && gap < 2000 ? gap : null });
    });
  }
  return out;
}

export interface Cell {
  n: number;
  errorRate: number;
  latency: number;
}

function summarize(obs: readonly Obs[]): Cell {
  const lat = obs.flatMap((o) => (o.latency === null ? [] : [o.latency]));
  return {
    n: obs.length,
    errorRate: obs.length === 0 ? 0 : obs.reduce((a, o) => a + o.error, 0) / obs.length,
    latency: lat.length === 0 ? 0 : lat.reduce((a, b) => a + b, 0) / lat.length,
  };
}

function resample<T>(xs: readonly T[], rng: Rng): T[] {
  return xs.map(() => xs[Math.floor(rng() * xs.length)] as T);
}

function percentile(sorted: readonly number[], p: number): number {
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(p * (sorted.length - 1))))] ?? 0;
}

export interface GroupResult {
  before: Cell;
  after: Cell;
  errorChange: number; // after minus before, as a fraction, -0.05 means 5 percentage points fewer errors
  latencyChange: number; // after minus before, in ms
}

export interface Analysis {
  trained: GroupResult;
  control: GroupResult;
  // drilled change minus untouched change, negative means the drills helped beyond plain practice
  errorEffect: number; // percentage points as a fraction
  latencyEffect: number; // ms
  errorEffectCI: [number, number];
  latencyEffectCI: [number, number];
  curve: { probe: number; trainedError: number; controlError: number; trainedLatency: number; controlLatency: number }[];
}

function groupResult(before: Obs[], after: Obs[]): GroupResult {
  const b = summarize(before);
  const a = summarize(after);
  return { before: b, after: a, errorChange: a.errorRate - b.errorRate, latencyChange: a.latency - b.latency };
}

// difference in differences with a bootstrap over keystrokes for a 95% interval
export function analyze(exp: Experiment, rng: Rng, iterations = 2000): Analysis | null {
  const probes = exp.sessions.filter((s) => s.tag === "probe");
  if (probes.length < BASELINE_PROBES + FINAL_PROBES || exp.trained.length === 0) return null;
  const base = probes.slice(0, BASELINE_PROBES);
  const fin = probes.slice(-FINAL_PROBES);

  const tb = observations(base, exp.trained);
  const ta = observations(fin, exp.trained);
  const cb = observations(base, exp.control);
  const ca = observations(fin, exp.control);
  const trained = groupResult(tb, ta);
  const control = groupResult(cb, ca);

  const errEffects: number[] = [];
  const latEffects: number[] = [];
  for (let i = 0; i < iterations; i++) {
    const t = groupResult(resample(tb, rng), resample(ta, rng));
    const c = groupResult(resample(cb, rng), resample(ca, rng));
    errEffects.push(t.errorChange - c.errorChange);
    latEffects.push(t.latencyChange - c.latencyChange);
  }
  errEffects.sort((a, b) => a - b);
  latEffects.sort((a, b) => a - b);

  const curve = probes.map((p, i) => {
    const t = summarize(observations([p], exp.trained));
    const c = summarize(observations([p], exp.control));
    return { probe: i + 1, trainedError: t.errorRate, controlError: c.errorRate, trainedLatency: t.latency, controlLatency: c.latency };
  });

  return {
    trained,
    control,
    errorEffect: trained.errorChange - control.errorChange,
    latencyEffect: trained.latencyChange - control.latencyChange,
    errorEffectCI: [percentile(errEffects, 0.025), percentile(errEffects, 0.975)],
    latencyEffectCI: [percentile(latEffects, 0.025), percentile(latEffects, 0.975)],
    curve,
  };
}

export function parseExperiment(raw: string | null): Experiment {
  if (!raw) return newExperiment();
  try {
    const o = JSON.parse(raw) as Partial<Experiment>;
    if (o.v === 1 && Array.isArray(o.trained) && Array.isArray(o.control) && Array.isArray(o.sessions)) {
      return { v: 1, trained: o.trained, control: o.control, sessions: o.sessions };
    }
  } catch {
    // falls through to a fresh experiment
  }
  return newExperiment();
}

// small seeded rng so the bootstrap gives the same interval every time for the same data
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
