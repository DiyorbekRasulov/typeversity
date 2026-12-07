// reads an export from the stats panel and prints the experiment result as a markdown table for the readme
// usage: npm run analyze -- path/to/typeversity-export.json
import { readFileSync } from "node:fs";
import { analyze, parseExperiment, PLAN, seededRng } from "../src/core/experiment";

const file = process.argv[2];
if (!file) {
  console.error("usage: npm run analyze -- path/to/typeversity-export.json");
  process.exit(1);
}

const data = JSON.parse(readFileSync(file, "utf8")) as { experiment?: unknown };
const exp = parseExperiment(JSON.stringify(data.experiment ?? null));
const result = analyze(exp, seededRng(1), 10000);

if (!result) {
  console.error(`not enough probe sessions yet, ${exp.sessions.length}/${PLAN.length} sessions done`);
  process.exit(1);
}

const pp = (x: number): string => `${x > 0 ? "+" : ""}${(x * 100).toFixed(1)} pts`;
const dms = (x: number): string => `${x > 0 ? "+" : ""}${Math.round(x)} ms`;
const rate = (x: number): string => `${(x * 100).toFixed(1)}%`;
const ms = (x: number): string => `${Math.round(x)} ms`;
const drills = exp.sessions.filter((s) => s.tag === "drill").length;

console.log(`drilled pairs: ${exp.trained.join(" ")}`);
console.log(`untouched pairs: ${exp.control.join(" ")}`);
console.log(`sessions: ${exp.sessions.length}, drills: ${drills}\n`);
console.log("| group | error rate before | after | change | latency before | after | change | keystrokes before / after |");
console.log("|---|---|---|---|---|---|---|---|");
for (const [name, g] of [["drilled", result.trained], ["not drilled", result.control]] as const) {
  console.log(
    `| ${name} | ${rate(g.before.errorRate)} | ${rate(g.after.errorRate)} | ${pp(g.errorChange)} | ${ms(g.before.latency)} | ${ms(g.after.latency)} | ${dms(g.latencyChange)} | ${g.before.n} / ${g.after.n} |`,
  );
}
console.log(`\ndrill effect on error rate: ${pp(result.errorEffect)} (95% bootstrap ci ${pp(result.errorEffectCI[0])} to ${pp(result.errorEffectCI[1])})`);
console.log(`drill effect on latency: ${dms(result.latencyEffect)} (95% bootstrap ci ${dms(result.latencyEffectCI[0])} to ${dms(result.latencyEffectCI[1])})`);
console.log("\nprobe curve (error rate drilled / not drilled, latency drilled / not drilled):");
for (const c of result.curve) {
  console.log(`probe ${c.probe}: ${rate(c.trainedError)} / ${rate(c.controlError)}, ${ms(c.trainedLatency)} / ${ms(c.controlLatency)}`);
}
