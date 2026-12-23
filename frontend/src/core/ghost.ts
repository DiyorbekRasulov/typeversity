import { getEnterInsertLength } from "./autoIndent";
import type { SavedSession } from "./history";
import { toChars } from "./normalize";

// a past run turned into something you can race
// steps says how many chars were filled in after each keystroke, in time order
export interface Ghost {
  text: string;
  steps: { t: number; typed: number }[];
  finishMs: number;
}

const isBreak = (ch: string | undefined): boolean => ch === undefined || ch === " " || ch === "\n";

// most timed runs stop halfway through the text, so the race is only over the part the ghost got through
// it ends at the furthest word the ghost finished, which gives every race a finish line both sides can reach
export function makeGhost(saved: SavedSession): Ghost | null {
  const target = toChars(saved.target);
  let end = 0;
  let finishMs = 0;
  for (const [t, index, actual] of saved.keys) {
    const finishedWord = actual === target[index] && !isBreak(actual) && isBreak(target[index + 1]);
    if (finishedWord && index + 1 > end) {
      end = index + 1;
      finishMs = t;
    }
  }
  if (end === 0 || finishMs <= 0) return null;

  // backspaces arent saved, so a correction shows up as the ghost jumping back on the next key it typed
  // auto indent isnt saved either, but it always follows an enter so it can be worked out again
  const steps = saved.keys
    .filter(([t]) => t <= finishMs)
    .map(([t, index, actual]) => {
      const added = actual === "\n" ? Math.max(getEnterInsertLength(target, index), 1) : 1;
      return { t, typed: Math.min(index + added, end) };
    });
  return { text: target.slice(0, end).join(""), steps, finishMs };
}

// how many chars the ghost had filled in at this point of the race
// binary search, because this runs on every animation frame
export function ghostTyped(ghost: Ghost, ms: number): number {
  let lo = 0;
  let hi = ghost.steps.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((ghost.steps[mid]?.t ?? Infinity) <= ms) lo = mid + 1;
    else hi = mid;
  }
  return ghost.steps[lo - 1]?.typed ?? 0;
}

export function describeLead(yours: number, ghosts: number): string {
  const lead = yours - ghosts;
  if (lead === 0) return "level with the ghost";
  return `${Math.abs(lead)} ${Math.abs(lead) === 1 ? "char" : "chars"} ${lead > 0 ? "ahead" : "behind"}`;
}

// rounded to a tenth of a second first, so it never says you won by 0.0s
export function describeResult(yourMs: number, ghostMs: number): string {
  const diff = Math.round((ghostMs - yourMs) / 100) / 10;
  if (diff === 0) return "dead heat with the ghost";
  return diff > 0 ? `you beat the ghost by ${diff.toFixed(1)}s` : `the ghost won by ${(-diff).toFixed(1)}s`;
}
