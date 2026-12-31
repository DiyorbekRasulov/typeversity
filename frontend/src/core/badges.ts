// a new badge for every full year of having an account, like the yearly coins in counter strike

export interface Badge {
  year: number;
  name: string;
  light: string; // the two colours of the coin
  dark: string;
}

const TIERS: readonly Omit<Badge, "year">[] = [
  { name: "newcomer", light: "#d5d8dd", dark: "#8f959f" },
  { name: "bronze", light: "#eab38a", dark: "#b0703f" },
  { name: "silver", light: "#f1f4f8", dark: "#9aa5b4" },
  { name: "gold", light: "#ffe28a", dark: "#cf9a1c" },
  { name: "emerald", light: "#9df0c4", dark: "#2fa36f" },
  { name: "sapphire", light: "#a9ccff", dark: "#5088dd" },
  { name: "ruby", light: "#ffb3bd", dark: "#dd6577" },
  { name: "amethyst", light: "#dcc0ff", dark: "#a077dd" },
  { name: "diamond", light: "#d6fbff", dark: "#63c1cf" },
  { name: "sunstone", light: "#ffd0a3", dark: "#ea8436" },
  { name: "legend", light: "#fff3c4", dark: "#dd83c1" },
];

// after the last design the year keeps counting up on the same coin
export function badgeFor(year: number): Badge {
  const tier = TIERS[Math.min(year, TIERS.length - 1)];
  if (!tier) throw new Error(`no badge for year ${year}`);
  return { year, ...tier };
}

// the same date some years later, someone who joined on feb 29 gets it on mar 1 in short years
export function anniversary(joined: Date, years: number): Date {
  return new Date(joined.getFullYear() + years, joined.getMonth(), joined.getDate());
}

export function fullYears(joined: Date, now: Date): number {
  const years = now.getFullYear() - joined.getFullYear();
  return Math.max(anniversary(joined, years) <= now ? years : years - 1, 0);
}

// newest first, everyone starts with the newcomer one
export function earnedBadges(joined: Date, now: Date): Badge[] {
  return Array.from({ length: fullYears(joined, now) + 1 }, (_, year) => badgeFor(year)).reverse();
}
