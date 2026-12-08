import { describe, expect, it } from "vitest";
import { canEditGoal, collectTags, createFireGoal, formatTags, parseTags } from "./goals";
import type { Goal } from "./types";

const vacation: Goal = { id: "g-vacation", name: "Vacation", targetAmount: 1000, targetDate: "2027-08-01" };

describe("canEditGoal", () => {
  it("canEditGoal_UserGoal_ReturnsTrue", () => {
    expect(canEditGoal(vacation)).toBe(true);
  });

  it("canEditGoal_FireGoal_ReturnsFalse", () => {
    expect(canEditGoal(createFireGoal())).toBe(false);
  });
});

describe("parseTags", () => {
  it("parseTags_MixedSeparatorsAndHashes_ReturnsCleanUniqueLowercase", () => {
    expect(parseTags("#Авто, #2027 авто;;  ##Відпустка")).toEqual(["авто", "2027", "відпустка"]);
  });

  it("parseTags_Empty_ReturnsEmpty", () => {
    expect(parseTags("  # ,")).toEqual([]);
  });
});

describe("formatTags / collectTags", () => {
  it("formatTags_Tags_PrefixesHash", () => {
    expect(formatTags(["a", "b"])).toBe("#a #b");
    expect(formatTags(undefined)).toBe("");
  });

  it("collectTags_Assets_ReturnsSortedUnion", () => {
    const a = (tags?: string[]) => ({ id: "x", name: "x", currency: "USD" as const, amount: 1, goalId: "g", createdAt: "", updatedAt: "", tags });
    expect(collectTags([a(["b", "a"]), a(["a", "c"]), a()])).toEqual(["a", "b", "c"]);
  });
});
