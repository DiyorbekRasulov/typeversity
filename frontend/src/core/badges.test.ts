import { describe, expect, it } from "vitest";
import { anniversary, badgeFor, earnedBadges, fullYears } from "./badges";

const joined = new Date(2026, 11, 31, 15, 30);

describe("fullYears", () => {
  it("goes up on the anniversary and not a day before", () => {
    expect(fullYears(joined, joined)).toBe(0);
    expect(fullYears(joined, new Date(2027, 11, 30, 23, 59))).toBe(0);
    expect(fullYears(joined, new Date(2027, 11, 31, 0, 0))).toBe(1);
    expect(fullYears(joined, new Date(2030, 5, 1))).toBe(3);
  });

  it("handles joining on feb 29", () => {
    const leap = new Date(2028, 1, 29);
    expect(anniversary(leap, 1)).toEqual(new Date(2029, 2, 1));
    expect(fullYears(leap, new Date(2029, 1, 28))).toBe(0);
    expect(fullYears(leap, new Date(2032, 1, 29))).toBe(4);
  });

  it("never goes negative when a computers clock is behind", () => {
    expect(fullYears(joined, new Date(2026, 0, 1))).toBe(0);
  });
});

describe("badges", () => {
  it("keeps every badge youve earned, newest first", () => {
    expect(earnedBadges(joined, joined).map((b) => b.name)).toEqual(["newcomer"]);
    expect(earnedBadges(joined, new Date(2029, 0, 5)).map((b) => b.name)).toEqual(["silver", "bronze", "newcomer"]);
  });

  it("has a different look for each of the first ten years, then keeps counting", () => {
    expect(new Set(Array.from({ length: 11 }, (_, y) => badgeFor(y).name)).size).toBe(11);
    expect(badgeFor(14)).toMatchObject({ year: 14, name: "legend" });
  });
});
