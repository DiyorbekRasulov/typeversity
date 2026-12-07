import { toChars } from "./normalize";

// key is a normal keypress, ime is a finished composition like dead keys or cjk input,
// paste is anything pasted or dropped in, auto is whitespace the app fills in for you in code mode
export type InputSource = "key" | "ime" | "paste" | "auto";

export type InputEvent =
  | { kind: "insert"; text: string; t: number; source?: InputSource; repeat?: boolean }
  | { kind: "backspace"; t: number; word?: boolean };

export interface Keystroke {
  t: number;
  index: number;
  expected: string;
  actual: string;
  correct: boolean;
}

export interface Session {
  target: readonly string[];
  typed: readonly string[];
  keystrokes: readonly Keystroke[];
  startedAt: number | null;
  finishedAt: number | null;
  ignored: { paste: number; repeat: number };
}

export function createSession(targetText: string): Session {
  return {
    target: toChars(targetText),
    typed: [],
    keystrokes: [],
    startedAt: null,
    finishedAt: null,
    ignored: { paste: 0, repeat: 0 },
  };
}

export function isFinished(s: Session): boolean {
  return s.finishedAt !== null;
}

// how many chars ctrl backspace removes, any trailing spaces plus the word before them
function wordDeleteCount(typed: readonly string[]): number {
  let i = typed.length;
  while (i > 0 && typed[i - 1] === " ") i--;
  while (i > 0 && typed[i - 1] !== " " && typed[i - 1] !== "\n") i--;
  return Math.max(typed.length - i, 1);
}

// pure reducer, never mutates the old session so the ui can diff or replay it
export function applyInput(s: Session, ev: InputEvent): Session {
  if (s.finishedAt !== null) return s;

  if (ev.kind === "backspace") {
    if (s.typed.length === 0) return s;
    const count = ev.word === true ? wordDeleteCount(s.typed) : 1;
    return { ...s, typed: s.typed.slice(0, s.typed.length - count) };
  }

  // pasting would make the score meaningless so it just gets counted and dropped
  if (ev.source === "paste") {
    return { ...s, ignored: { ...s.ignored, paste: s.ignored.paste + 1 } };
  }
  // holding a key down fires auto repeat events, those arent real keystrokes
  if (ev.repeat === true) {
    return { ...s, ignored: { ...s.ignored, repeat: s.ignored.repeat + 1 } };
  }

  const chars = toChars(ev.text);
  if (chars.length === 0) return s;

  const typed = [...s.typed];
  const keystrokes = [...s.keystrokes];
  for (const actual of chars) {
    const index = typed.length;
    const expected = s.target[index];
    if (expected === undefined) break; // no typing past the end
    typed.push(actual);
    // auto filled indentation shows up as typed but you didnt press those keys
    if (ev.source !== "auto") {
      keystrokes.push({ t: ev.t, index, expected, actual, correct: actual === expected });
    }
  }

  const startedAt = s.startedAt ?? ev.t;
  // a typo on the very last char shouldnt end the test before you get the chance to fix it
  const done = typed.length === s.target.length && typed[typed.length - 1] === s.target[s.target.length - 1];
  return { ...s, typed, keystrokes, startedAt, finishedAt: done ? ev.t : null };
}

export function replay(targetText: string, events: readonly InputEvent[]): Session {
  return events.reduce(applyInput, createSession(targetText));
}

export type CharStatus = "correct" | "incorrect" | "pending";

export function charStatus(s: Session, index: number): CharStatus {
  const typed = s.typed[index];
  if (typed === undefined) return "pending";
  return typed === s.target[index] ? "correct" : "incorrect";
}
