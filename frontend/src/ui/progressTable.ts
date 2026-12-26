import { formatDuration, type Summary } from "../core/results";

export function renderProgress(rows: readonly Summary[]): string {
  const cells = (s: Summary): string =>
    s.tests === 0
      ? `<td>0</td><td>-</td><td>-</td><td>-</td><td>-</td>`
      : `<td>${s.tests}</td><td>${Math.round(s.wpm)}</td><td>${Math.round(s.best)}</td><td>${Math.round(s.accuracy * 100)}%</td><td>${formatDuration(s.ms)}</td>`;
  return `<table class="weakTable"><thead><tr><th></th><th>tests</th><th>avg wpm</th><th>best wpm</th><th>accuracy</th><th>time typing</th></tr></thead><tbody>${rows
    .map((s) => `<tr><td>${s.label}</td>${cells(s)}</tr>`)
    .join("")}</tbody></table>`;
}
