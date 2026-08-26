// draws a simple svg line graph from an array of samples
// samples is an array of objects shaped like { second, wpm }
export function renderWpmGraph(samples) {
  if (samples.length < 2) {
    return `<p>not enough data for a graph</p>`;
  }

  const width = 600;
  const height = 150;
  const padding = 20;

  const maxWpm = Math.max(...samples.map((s) => s.wpm), 10);
  const maxSecond = samples[samples.length - 1].second;

  // convert a sample into an x y coordinate inside the svg canvas
  function toPoint(sample) {
    const x = padding + (sample.second / maxSecond) * (width - padding * 2);
    const y = height - padding - (sample.wpm / maxWpm) * (height - padding * 2);
    return `${x},${y}`;
  }

  const points = samples.map(toPoint).join(" ");

  return `
    <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <polyline
        points="${points}"
        fill="none"
        stroke="#33ff33"
        stroke-width="2"
      />
    </svg>
  `;
}