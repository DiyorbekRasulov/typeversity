import type { Weakness } from "../core/weakness";

const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

// draws a keyboard where each key gets brighter the more it costs you
// the number on each key is its cost in ms so the colour is never the only signal
export function renderHeatmap(keys: readonly Weakness[]): string {
  const byKey = new Map(keys.map((k) => [k.gram, k]));
  const costs = keys.filter((k) => /^[a-z]$/.test(k.gram)).map((k) => k.cost);
  const lo = Math.min(...costs);
  const hi = Math.max(...costs);

  const keyHtml = (ch: string): string => {
    const w = byKey.get(ch);
    if (!w) return `<div class="hkey empty" aria-label="${ch}: no data yet"><b>${ch}</b><span>-</span></div>`;
    const heat = hi > lo ? (w.cost - lo) / (hi - lo) : 0;
    const label = `${ch}: ${Math.round(w.cost)} ms per keystroke, ${Math.round(w.errorRate * 100)}% errors`;
    return `<div class="hkey${heat > 0.66 ? " hot" : ""}" style="--heat:${heat.toFixed(2)}" title="${label}" aria-label="${label}"><b>${ch}</b><span>${Math.round(w.cost)}</span></div>`;
  };

  return `<div class="heatmap" role="list" aria-label="per key cost">${ROWS.map(
    (row, i) => `<div class="hrow" style="--indent:${i}">${Array.from(row, keyHtml).join("")}</div>`,
  ).join("")}</div>`;
}

export function renderWeakList(bigrams: readonly Weakness[]): string {
  if (bigrams.length === 0) return `<p>no data yet, finish a few tests first</p>`;
  const rows = bigrams
    .map((b) => `<tr><td>${b.gram}</td><td>${Math.round(b.cost)}</td><td>${Math.round(b.latency)}</td><td>${Math.round(b.errorRate * 100)}%</td><td>${b.attempts}</td></tr>`)
    .join("");
  return `<table class="weakTable"><thead><tr><th>pair</th><th>cost ms</th><th>latency ms</th><th>errors</th><th>seen</th></tr></thead><tbody>${rows}</tbody></table>`;
}
