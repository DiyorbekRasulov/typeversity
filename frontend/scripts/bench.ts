// times the engine per keystroke so the readme latency claim has a number behind it
// usage: npm run bench
import { seededRng } from "../src/core/experiment";
import { generateWords } from "../src/core/generators";
import { applyInput, createSession, type Session } from "../src/core/session";

const RUNS = 200;
const text = generateWords(100, seededRng(1));
const chars = Array.from(text);
const samples: number[] = [];

for (let run = 0; run < RUNS; run++) {
  let s: Session = createSession(text);
  chars.forEach((c, i) => {
    const start = performance.now();
    s = applyInput(s, { kind: "insert", text: c, t: i * 100 });
    samples.push(performance.now() - start);
  });
}

samples.sort((a, b) => a - b);
const at = (p: number): string => `${((samples[Math.floor(p * (samples.length - 1))] ?? 0) * 1000).toFixed(1)} µs`;
console.log(`${samples.length} keystrokes over ${RUNS} runs of a ${chars.length} char test`);
console.log(`median ${at(0.5)}, p99 ${at(0.99)}, max ${at(1)}`);
