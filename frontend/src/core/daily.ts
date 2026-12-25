import { seededRng } from "./experiment";
import { generateWords } from "./generators";
import type { SavedSession } from "./history";

export const DAILY_WORDS = 40;

// the date is the seed, so everyone gets the same words on the same day without a server
// changing the word list changes every past text too, which resets streaks
export function dailyText(date: Date): string {
  const seed = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
  return generateWords(DAILY_WORDS, seededRng(seed));
}

const dayBefore = (d: Date): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);

// a run counts for the day it was started, so finishing just after midnight still counts
// checking the text means racing an old daily run today cant count as todays
function dailyDay(s: SavedSession): string | null {
  if (s.mode !== "daily") return null;
  const lastKey = s.keys[s.keys.length - 1]?.[0] ?? 0;
  const started = new Date(s.at - lastKey);
  return s.target === dailyText(started) ? started.toDateString() : null;
}

export interface DailyStatus {
  tries: number;
  best: SavedSession | null; // fastest run of the day
  streak: number; // days in a row, today only adds to it once its done
}

// worked out from history every time, so there is nothing extra to save or keep in sync
export function dailyStatus(history: readonly SavedSession[], today: Date): DailyStatus {
  const days = new Set<string>();
  let tries = 0;
  let best: SavedSession | null = null;
  for (const s of history) {
    const day = dailyDay(s);
    if (day === null) continue;
    days.add(day);
    if (day !== today.toDateString()) continue;
    tries++;
    if (best === null || s.wpm > best.wpm) best = s;
  }

  let streak = 0;
  let day = tries > 0 ? today : dayBefore(today);
  while (days.has(day.toDateString())) {
    streak++;
    day = dayBefore(day);
  }
  return { tries, best, streak };
}

export const describeStreak = (streak: number): string => `${streak} day streak`;

export const shortDay = (d: Date): string => d.toLocaleDateString("en-US", { month: "short", day: "numeric" }).toLowerCase();

export function shareText(status: DailyStatus, today: Date, url: string): string {
  if (!status.best) return "";
  const { wpm, accuracy } = status.best;
  return [
    `typeversity daily, ${shortDay(today)}`,
    `${Math.round(wpm)} wpm, ${Math.round(accuracy * 100)}% accuracy, ${status.tries === 1 ? "first try" : `best of ${status.tries} tries`}`,
    describeStreak(status.streak),
    url,
  ].join("\n");
}
