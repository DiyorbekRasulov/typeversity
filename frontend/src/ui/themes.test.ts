import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { THEMES } from "../core/settings";

const css = readFileSync(new URL("../style.css", import.meta.url), "utf8");

type Rgb = [number, number, number];

function colorsOf(theme: string): (name: string) => Rgb {
  const block = css.split(`body[data-theme="${theme}"] {`)[1]?.split("}")[0] ?? "";
  return (name) => {
    const hex = new RegExp(`--${name}: #([0-9a-f]{6});`).exec(block)?.[1];
    if (!hex) throw new Error(`${theme} is missing --${name}`);
    const n = parseInt(hex, 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
  };
}

// the wcag formulas for how bright a colour looks and how far apart two of them are
function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Rgb, b: Rgb): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

describe.each(THEMES)("%s theme", (theme) => {
  const color = colorsOf(theme);

  it("keeps all text at wcag aa contrast", () => {
    const onPanel = ["accent", "typed", "untyped", "text", "muted", "error", "second"].map((c) => [c, "panel"]);
    const onButton = ["accent", "text", "muted"].map((c) => [c, "button"]);
    const onPage = ["accent", "text", "muted"].map((c) => [c, "page"]); // the top bar
    for (const [text = "", back = ""] of [...onPanel, ...onButton, ...onPage]) {
      expect(contrast(color(text), color(back)), `${text} on ${back}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("makes typed letters easy to tell from the ones still to type", () => {
    expect(contrast(color("typed"), color("untyped"))).toBeGreaterThan(2.5);
  });
});

// same mix as .hkey in the css, and the same point where heatmap.ts switches to black text
it.each([
  ["dark", [12, 12, 12], [255, 255, 255]],
  ["light", [255, 255, 255], [0, 0, 0]],
] as [string, Rgb, Rgb][])("heatmap keys stay readable from coldest to hottest on %s themes", (_, base, cold) => {
  for (let i = 0; i <= 100; i++) {
    const mix = 0.08 + (i / 100) * 0.72;
    const back = base.map((v, c) => v * (1 - mix) + ([255, 189, 46][c] ?? 0) * mix) as Rgb;
    expect(contrast(i > 66 ? [0, 0, 0] : cold, back), `heat ${i}%`).toBeGreaterThanOrEqual(4.5);
  }
});
