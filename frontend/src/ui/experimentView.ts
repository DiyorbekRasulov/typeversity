import { analyze, nextStep, PLAN, seededRng, type Analysis, type Experiment } from "../core/experiment";

const pp = (x: number): string => `${x > 0 ? "+" : ""}${(x * 100).toFixed(1)} pts`;
const dms = (x: number): string => `${x > 0 ? "+" : ""}${Math.round(x)} ms`;

function renderAnalysis(a: Analysis): string {
  return `
    <table class="weakTable">
      <thead><tr><th></th><th>errors before</th><th>after</th><th>change</th><th>latency change</th><th>n</th></tr></thead>
      <tbody>
        <tr><td>drilled</td><td>${(a.trained.before.errorRate * 100).toFixed(1)}%</td><td>${(a.trained.after.errorRate * 100).toFixed(1)}%</td><td>${pp(a.trained.errorChange)}</td><td>${dms(a.trained.latencyChange)}</td><td>${a.trained.before.n}/${a.trained.after.n}</td></tr>
        <tr><td>not drilled</td><td>${(a.control.before.errorRate * 100).toFixed(1)}%</td><td>${(a.control.after.errorRate * 100).toFixed(1)}%</td><td>${pp(a.control.errorChange)}</td><td>${dms(a.control.latencyChange)}</td><td>${a.control.before.n}/${a.control.after.n}</td></tr>
      </tbody>
    </table>
    <p>drill effect on errors: ${pp(a.errorEffect)} (95% ci ${pp(a.errorEffectCI[0])} to ${pp(a.errorEffectCI[1])})</p>
    <p>drill effect on latency: ${dms(a.latencyEffect)} (95% ci ${dms(a.latencyEffectCI[0])} to ${dms(a.latencyEffectCI[1])})</p>
  `;
}

export function renderExperiment(exp: Experiment): string {
  const done = exp.sessions.length;
  const step = nextStep(exp);
  const groups = exp.trained.length > 0 ? `<p>drilled: ${exp.trained.join(" ")}</p><p>not drilled: ${exp.control.join(" ")}</p>` : "";
  const result = analyze(exp, seededRng(1));
  const action =
    step === null
      ? `<button class="linkBtn" data-action="experiment-reset">$ start over</button>`
      : `<button class="linkBtn" data-action="experiment-next">$ ${done === 0 ? "start" : "continue"} experiment (${done + 1}/${PLAN.length}: ${step})</button>`;
  return `
    <h2>experiment</h2>
    <p>${done}/${PLAN.length} sessions done. 30 word drills and 60 word probes, around 20 minutes total.</p>
    ${groups}
    ${result ? renderAnalysis(result) : ""}
    <div class="actions">${action}${done > 0 && step !== null ? `<button class="linkBtn" data-action="experiment-reset">$ reset</button>` : ""}</div>
  `;
}
