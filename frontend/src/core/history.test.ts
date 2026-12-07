import { describe, expect, it } from "vitest";
import { appendHistory, fromSaved, HISTORY_LIMIT, parseHistory, toSaved } from "./history";
import { replay, type InputEvent } from "./session";
import { keyStats } from "./stats";

const events: InputEvent[] = [
  { kind: "insert", text: "t", t: 1000 },
  { kind: "insert", text: "x", t: 1100 },
  { kind: "backspace", t: 1200 },
  { kind: "insert", text: "h", t: 1300 },
  { kind: "insert", text: "e", t: 1420 },
];

describe("history", () => {
  it("round trips a session without changing its key stats", () => {
    const s = replay("the", events);
    const saved = toSaved(s, "words", 0, 1420);
    const back = fromSaved(JSON.parse(JSON.stringify(saved)));
    expect(keyStats([back])).toEqual(keyStats([s]));
    expect(saved.keys[0]).toEqual([0, 0, "t"]);
    expect(saved.accuracy).toBe(0.75);
  });

  it("keeps the tag only when there is one", () => {
    const s = replay("a", [{ kind: "insert", text: "a", t: 0 }]);
    expect("tag" in toSaved(s, "words", 0, 0)).toBe(false);
    expect(toSaved(s, "drill", 0, 0, "drill").tag).toBe("drill");
  });

  it("drops broken or unknown entries instead of crashing", () => {
    const good = toSaved(replay("a", [{ kind: "insert", text: "a", t: 0 }]), "words", 0, 0);
    const raw = JSON.stringify([good, { v: 2 }, null, { ...good, keys: [["x"]] }]);
    expect(parseHistory(raw)).toEqual([good]);
    expect(parseHistory("not json")).toEqual([]);
    expect(parseHistory(null)).toEqual([]);
  });

  it("keeps only the newest sessions", () => {
    const one = toSaved(replay("a", [{ kind: "insert", text: "a", t: 0 }]), "words", 0, 0);
    let h = Array.from({ length: HISTORY_LIMIT }, (_, i) => ({ ...one, at: i }));
    h = appendHistory(h, { ...one, at: -1 });
    expect(h).toHaveLength(HISTORY_LIMIT);
    expect(h[h.length - 1]?.at).toBe(-1);
    expect(h[0]?.at).toBe(1);
  });
});
