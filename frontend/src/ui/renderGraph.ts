import type { WpmSample } from "../core/stats";

// draws a simple svg line graph from one wpm sample per second
export function renderWpmGraph(samples: readonly WpmSample[]): string {
  const last = samples[samples.length - 1];
  if (samples.length < 2 || last === undefined || last.second === 0) {
    return `<p>not enough data for a graph</p>`;
  }

  const width = 600;
  const height = 150;
  const padding = 20;
  const maxWpm = Math.max(...samples.map((s) => s.wpm), 10);

  // convert a sample into an x y coordinate inside the svg
  const toPoint = (s: WpmSample): string => {
    const x = padding + (s.second / last.second) * (width - padding * 2);
    const y = height - padding - (s.wpm / maxWpm) * (height - padding * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  };

  return `
    <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="wpm over time, peak ${maxWpm}">
      <line x1="${padding}" y1="${height - padding}" x2="${width - padding}" y2="${height - padding}" style="stroke: var(--border)" />
      <text x="${padding}" y="${padding - 6}" style="fill: var(--muted)" font-size="11">${maxWpm} wpm</text>
      <text x="${width - padding}" y="${height - 4}" style="fill: var(--muted)" font-size="11" text-anchor="end">${last.second}s</text>
      <polyline points="${samples.map(toPoint).join(" ")}" fill="none" style="stroke: var(--accent)" stroke-width="2" />
    </svg>
  `;
}
