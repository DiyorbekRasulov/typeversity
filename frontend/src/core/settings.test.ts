import { describe, expect, it } from "vitest";
import { newExperiment } from "./experiment";
import { toSaved } from "./history";
import { toResult } from "./results";
import { replay } from "./session";
import { cleanName, DEFAULT_SETTINGS, mergeImport, parseSettings } from "./settings";

const saved = (at: number, text = "ab") =>
  toSaved(replay(text, [{ kind: "insert", text, t: 0, source: "ime" }]), "words", at, 0);

describe("cleanName", () => {
  it("keeps unix style names", () => {
    expect(cleanName("  Diyor_99 ")).toBe("diyor_99");
  });
  it("strips anything that could break the prompt or the html", () => {
    expect(cleanName("<b>hi</b>")).toBe("bhib");
  });
  it("falls back to guest when nothing is left", () => {
    expect(cleanName("!!!")).toBe("guest");
  });
  it("caps the length", () => {
    expect(cleanName("a".repeat(40))).toHaveLength(16);
  });
});

describe("parseSettings", () => {
  it("uses defaults for missing or broken data", () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings("{oops")).toEqual(DEFAULT_SETTINGS);
  });
  it("keeps valid values and fixes bad ones", () => {
    expect(parseSettings(JSON.stringify({ name: "Diyor", textSize: "l", theme: "paper" }))).toEqual({ name: "diyor", textSize: "l", theme: "paper" });
    expect(parseSettings(JSON.stringify({ name: 5, textSize: "xl", theme: "neon" }))).toEqual(DEFAULT_SETTINGS);
  });
  it("keeps the old look for settings saved before themes existed", () => {
    expect(parseSettings(JSON.stringify({ name: "diyor", textSize: "s" })).theme).toBe("terminal");
  });
});

describe("mergeImport", () => {
  it("adds only tests this browser doesnt have yet, in time order", () => {
    const mine = [saved(1), saved(3)];
    const file = JSON.stringify({ history: [saved(2), saved(3)], experiment: newExperiment() });
    const result = mergeImport(file, mine, mine.map(toResult), newExperiment());
    expect(result?.added).toBe(1);
    expect(result?.history.map((s) => s.at)).toEqual([1, 2, 3]);
  });

  it("brings over lifetime results that are too old to still be in history", () => {
    const file = JSON.stringify({ history: [saved(5)], results: [toResult(saved(4)), toResult(saved(5))] });
    const result = mergeImport(file, [], [], newExperiment());
    expect(result?.added).toBe(2);
    expect(result?.results.map((r) => r.at)).toEqual([4, 5]);
  });

  it("keeps whichever experiment got further", () => {
    const further = { ...newExperiment(), sessions: [saved(1), saved(2)] };
    const file = JSON.stringify({ history: [], experiment: further });
    expect(mergeImport(file, [], [], newExperiment())?.experiment).toEqual(further);
    expect(mergeImport(JSON.stringify({ history: [] }), [], [], further)?.experiment).toEqual(further);
  });

  it("refuses files that arent an export", () => {
    expect(mergeImport("not json", [], [], newExperiment())).toBeNull();
    expect(mergeImport(JSON.stringify({ hello: 1 }), [], [], newExperiment())).toBeNull();
  });
});
