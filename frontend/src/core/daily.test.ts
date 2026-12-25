import { describe, expect, it } from "vitest";
import { dailyStatus, dailyText, DAILY_WORDS, shareText } from "./daily";
import type { SavedSession } from "./history";

const at = (day: number, hour = 12, minute = 0): Date => new Date(2026, 11, day, hour, minute);

// a run that took 20 seconds and finished at the given time
const run = (finished: Date, wpm = 60, target = dailyText(finished), mode = "daily"): SavedSession => ({
  v: 1,
  at: finished.getTime(),
  mode,
  target,
  wpm,
  accuracy: 0.97,
  keys: [[0, 0, "a"], [20000, 1, "b"]],
});

describe("dailyText", () => {
  it("is the same all day and different the next day", () => {
    expect(dailyText(at(25, 0))).toBe(dailyText(at(25, 23)));
    expect(dailyText(at(25))).not.toBe(dailyText(at(26)));
    expect(dailyText(at(25)).split(" ")).toHaveLength(DAILY_WORDS);
  });

  it("never changes for a given date, or everyone would lose their streak", () => {
    expect(dailyText(at(25)).split(" ").slice(0, 5).join(" ")).toBe("two than number his like");
  });
});

describe("dailyStatus", () => {
  it("counts todays tries and keeps the fastest", () => {
    const status = dailyStatus([run(at(25, 9), 60), run(at(25, 10), 72), run(at(25, 11), 65)], at(25));
    expect(status.tries).toBe(3);
    expect(status.best?.wpm).toBe(72);
    expect(status.streak).toBe(1);
  });

  it("counts days in a row and stops at a gap", () => {
    expect(dailyStatus([run(at(21)), run(at(23)), run(at(24)), run(at(25))], at(25)).streak).toBe(3);
  });

  it("keeps the streak alive until today is over", () => {
    const past = [run(at(23)), run(at(24))];
    expect(dailyStatus(past, at(25))).toEqual({ tries: 0, best: null, streak: 2 });
    expect(dailyStatus(past, at(26)).streak).toBe(0);
  });

  it("counts a run for the day it was started when it ends after midnight", () => {
    const late = run(new Date(2026, 11, 26, 0, 0, 5), 60, dailyText(at(25)));
    expect(dailyStatus([late], at(25)).tries).toBe(1);
  });

  it("ignores other modes and old dailies raced again today", () => {
    const status = dailyStatus([run(at(25), 60, dailyText(at(25)), "words"), run(at(25), 60, dailyText(at(20)))], at(25));
    expect(status).toEqual({ tries: 0, best: null, streak: 0 });
  });
});

describe("shareText", () => {
  it("puts the best run, the streak and the link in", () => {
    const status = dailyStatus([run(at(24)), run(at(25, 9), 61.6), run(at(25, 10), 58)], at(25));
    expect(shareText(status, at(25), "https://example.com/")).toBe(
      "typeversity daily, dec 25\n62 wpm, 97% accuracy, best of 2 tries\n2 day streak\nhttps://example.com/",
    );
  });
});
