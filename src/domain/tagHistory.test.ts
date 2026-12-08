import { describe, expect, it } from "vitest";
import { buildTagHistory, goalsForTags, tagKey, TOTAL_KEY, valueByGoal } from "./tagHistory";
import type { Goal, Snapshot } from "./types";

const goals: Goal[] = [
  { id: "a", name: "A", targetAmount: 1, targetDate: "", tags: ["x", "y"] },
  { id: "b", name: "B", targetAmount: 1, targetDate: "", tags: ["y"] },
  { id: "c", name: "C", targetAmount: 1, targetDate: "" },
];

const snap = (date: string, stocks: [string, number][], generic: [string, number][] = []): Snapshot =>
  ({
    id: date,
    date,
    timestamp: `${date}T10:00:00Z`,
    totalMarketValue: 0,
    totalCostBasis: 0,
    positionsSummary: "",
    note: "",
    stocks: stocks.map(([goalId, value]) => ({ ticker: "T", shares: 1, value, goalId, goalName: goalId })),
    genericAssets: generic.map(([goalId, usdValue]) => ({ id: goalId, name: "g", currency: "USD", amount: usdValue, usdValue, goalId, goalName: goalId })),
  }) as Snapshot;

describe("goalsForTags", () => {
  it("goalsForTags_NoTags_ReturnsAll", () => expect(goalsForTags(goals, [])).toHaveLength(3));
  it("goalsForTags_Tag_ReturnsMatching", () => expect(goalsForTags(goals, ["x"]).map((g) => g.id)).toEqual(["a"]));
});

describe("valueByGoal", () => {
  it("valueByGoal_StocksAndGeneric_SumsPerGoal", () => {
    expect(valueByGoal(snap("2026-01-01", [["a", 10]], [["a", 5], ["b", 1]]))).toEqual({ a: 15, b: 1 });
  });
  it("valueByGoal_LegacySnapshot_ReturnsNull", () => {
    expect(valueByGoal({ id: "l", date: "d", timestamp: "t", totalMarketValue: 1, totalCostBasis: 1, positionsSummary: "", note: "" })).toBeNull();
  });
});

describe("buildTagHistory", () => {
  const snapshots = [snap("2026-11-01", [["a", 100], ["b", 50], ["c", 999]])];
  const current = { a: 120, b: 60, c: 1000 };

  it("buildTagHistory_TwoTags_TotalCountsSharedGoalOnce", () => {
    const pts = buildTagHistory(snapshots, goals, current, ["x", "y"], "all", "2026-12-08");
    expect(pts[0][TOTAL_KEY]).toBe(150);
    expect(pts[0][tagKey("x")]).toBe(100);
    expect(pts[0][tagKey("y")]).toBe(150);
    expect(pts[1]).toMatchObject({ live: true, [TOTAL_KEY]: 180 });
  });

  it("buildTagHistory_NoTags_SumsAllGoals", () => {
    expect(buildTagHistory(snapshots, goals, current, [], "all", "2026-12-08")[0][TOTAL_KEY]).toBe(1149);
  });

  it("buildTagHistory_MissingRate_SkipsLivePoint", () => {
    const pts = buildTagHistory(snapshots, goals, { ...current, a: null }, ["x"], "all", "2026-12-08");
    expect(pts.some((p) => p.live)).toBe(false);
  });
});
