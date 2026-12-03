import { describe, expect, it } from "vitest";
import { buildGoalHistory, getGoalSlices, sumSelectedGoals } from "./goalCapital";
import type { AppState, Snapshot } from "./types";

const goals = [
  { id: "fire", name: "FIRE", targetAmount: 0, targetDate: "", builtIn: true },
  { id: "car", name: "Авто", targetAmount: 5000, targetDate: "2027-01-01" },
];

const state: Pick<AppState, "assets" | "genericAssets" | "fx" | "goals"> = {
  goals,
  assets: [{ ticker: "VOO", shares: 2, avgBuyPrice: 400, marketPrice: 500, goalId: "fire" }],
  genericAssets: [{ id: "g1", name: "Кеш", currency: "USD", amount: 300, goalId: "car", createdAt: "", updatedAt: "" }],
  fx: null,
};

const snap = (date: string, over: Partial<Snapshot> = {}): Snapshot => ({
  id: date,
  date,
  timestamp: `${date}T10:00:00Z`,
  totalMarketValue: 0,
  totalCostBasis: 0,
  positionsSummary: "",
  note: "",
  combinedWealth: 0,
  stocks: [{ ticker: "VOO", shares: 1, value: 400, goalId: "fire", goalName: "FIRE" }],
  genericAssets: [{ id: "g1", name: "Кеш", currency: "USD", amount: 200, usdValue: 200, goalId: "car", goalName: "Авто" }],
  ...over,
});

describe("goal slices", () => {
  it("getGoalSlices_SumsStocksAndGenericPerGoal", () => {
    expect(getGoalSlices(state).map((s) => s.value)).toEqual([1000, 300]);
  });

  it("sumSelectedGoals_EmptySelection_MeansAll", () => {
    expect(sumSelectedGoals(getGoalSlices(state), new Set())).toBe(1300);
  });

  it("sumSelectedGoals_Subset_SumsOnlySelected", () => {
    expect(sumSelectedGoals(getGoalSlices(state), new Set(["car"]))).toBe(300);
    expect(sumSelectedGoals(getGoalSlices(state), new Set(["car", "fire"]))).toBe(1300);
  });

  it("sumSelectedGoals_MissingRateInSelectedGoal_ReturnsNull", () => {
    const slices = [{ id: "a", name: "A", value: 10 }, { id: "b", name: "B", value: null }];
    expect(sumSelectedGoals(slices, new Set(["a"]))).toBe(10);
    expect(sumSelectedGoals(slices, new Set(["b"]))).toBeNull();
    expect(sumSelectedGoals(slices, new Set())).toBeNull();
  });
});

describe("buildGoalHistory", () => {
  it("buildGoalHistory_FiltersByGoalAndAppendsLivePoint", () => {
    const pts = buildGoalHistory([snap("2026-10-01")], 300, new Set(["car"]), "all", "2026-11-20");
    expect(pts).toEqual([
      { date: "2026-10-01", total: 200, live: false },
      { date: "2026-11-20", total: 300, live: true },
    ]);
  });

  it("buildGoalHistory_SkipsLegacySnapshotsWithoutGoals", () => {
    const legacy = snap("2026-01-01", { stocks: undefined, genericAssets: undefined });
    const pts = buildGoalHistory([legacy, snap("2026-10-01")], null, new Set(), "all", "2026-11-20");
    expect(pts).toEqual([{ date: "2026-10-01", total: 600, live: false }]);
  });

  it("buildGoalHistory_AppliesPeriodCutoff", () => {
    const pts = buildGoalHistory([snap("2026-01-01"), snap("2026-10-01")], null, new Set(), "3m", "2026-11-20");
    expect(pts.map((p) => p.date)).toEqual(["2026-10-01"]);
  });
});
