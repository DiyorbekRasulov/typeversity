import { describe, expect, it } from "vitest";
import { describeLead, describeResult, ghostTyped, makeGhost } from "./ghost";
import { toSaved } from "./history";
import { replay, type InputEvent } from "./session";

const key = (text: string, t: number): InputEvent => ({ kind: "insert", text, t });
const save = (target: string, events: InputEvent[], mode = "words") => toSaved(replay(target, events), mode, 0, 9999);

// types each char 100 ms apart, starting at 5000 to prove the ghost clock starts at zero
const typeOut = (text: string): InputEvent[] => Array.from(text, (ch, i) => key(ch, 5000 + i * 100));

describe("makeGhost", () => {
  it("replays a finished run with its original timing", () => {
    const ghost = makeGhost(save("hi yo", typeOut("hi yo")));
    expect(ghost?.text).toBe("hi yo");
    expect(ghost?.finishMs).toBe(400);
    expect([0, 99, 100, 250, 400, 9000].map((ms) => ghost && ghostTyped(ghost, ms))).toEqual([1, 1, 2, 3, 5, 5]);
  });

  it("cuts a run that ran out of time back to its last finished word", () => {
    const ghost = makeGhost(save("one two three", typeOut("one two thr")));
    expect(ghost?.text).toBe("one two");
    expect(ghost?.finishMs).toBe(600);
  });

  it("jumps back when the ghost fixed a mistake", () => {
    const ghost = makeGhost(save("cat", [key("c", 0), key("x", 100), key("x", 200), { kind: "backspace", t: 250, word: true }, key("c", 400), key("a", 500), key("t", 600)]));
    expect([200, 399, 400, 600].map((ms) => ghost && ghostTyped(ghost, ms))).toEqual([3, 3, 1, 3]);
    expect(ghost?.finishMs).toBe(600);
  });

  it("never moves the ghost past the finish line", () => {
    // the typo at the end of the first word was only fixed after typing further
    const events = [key("a", 0), key("x", 100), key(" ", 200), key("c", 300)];
    const back: InputEvent[] = [350, 360, 370].map((t) => ({ kind: "backspace", t }));
    const ghost = makeGhost(save("ab cd", [...events, ...back, key("b", 400)]));
    expect(ghost?.text).toBe("ab");
    expect(ghost && ghostTyped(ghost, 300)).toBe(2);
  });

  it("works out the auto indent after enter in code mode", () => {
    const events: InputEvent[] = [key("a", 0), key("\n", 100), { kind: "insert", text: "  ", t: 100, source: "auto" }, key("b", 200)];
    const ghost = makeGhost(save("a\n  b", events, "code"));
    expect(ghost && ghostTyped(ghost, 100)).toBe(4);
  });

  it("gives nothing to race when no word was finished", () => {
    expect(makeGhost(save("hello", typeOut("hel")))).toBeNull();
    expect(makeGhost(save("hello", []))).toBeNull();
  });

  it("the live engine finishes the ghosts text at the same moment the ghost does", () => {
    const events = typeOut("one two thr");
    const ghost = makeGhost(save("one two three", events));
    const live = replay(ghost?.text ?? "", events);
    expect((live.finishedAt ?? 0) - (live.startedAt ?? 0)).toBe(ghost?.finishMs);
  });
});

describe("race text", () => {
  it("says who is ahead", () => {
    expect(describeLead(5, 5)).toBe("level with the ghost");
    expect(describeLead(6, 5)).toBe("1 char ahead");
    expect(describeLead(2, 5)).toBe("3 chars behind");
  });

  it("says who won, and calls anything under a tenth of a second a tie", () => {
    expect(describeResult(9000, 10200)).toBe("you beat the ghost by 1.2s");
    expect(describeResult(10200, 9000)).toBe("the ghost won by 1.2s");
    expect(describeResult(10010, 10000)).toBe("dead heat with the ghost");
  });
});
