import { describe, expect, it } from "vitest";
import { buildTagHistory, currentItems, snapshotItems, tagKey, TOTAL_KEY, type TagItem } from "./tagHistory";
import type { GenericAsset, Goal, Snapshot } from "./types";

const goals: Goal[] = [
  { id: "a", name: "A", targetAmount: 1, targetDate: "", tags: ["x", "y"] },
  { id: "b", name: "B", targetAmount: 1, targetDate: "", tags: ["y"] },
  { id: "c", name: "C", targetAmount: 1, targetDate: "" },
];
const asset = (id: string, goalId: string, tags?: string[]): GenericAsset =>
  ({ id, name: id, currency: "USD", amount: 1, goalId, createdAt: "", updatedAt: "", ...(tags ? { tags } : {}) });
// c1 лежить у цілі без тегів, але має власний тег "own"
const assets = [asset("c1", "c", ["own"]), asset("c2", "c")];

const snap = (date: string, stocks: [string, number][], generic: [string, string, number][] = []): Snapshot =>
  ({
    id: date, date, timestamp: `${date}T10:00:00Z`, totalMarketValue: 0, totalCostBasis: 0, positionsSummary: "", note: "",
    stocks: stocks.map(([goalId, value]) => ({ ticker: "T", shares: 1, value, goalId, goalName: goalId })),
    genericAssets: generic.map(([id, goalId, usdValue]) => ({ id, name: id, currency: "USD", amount: usdValue, usdValue, goalId, goalName: goalId })),
  }) as Snapshot;

describe("snapshotItems", () => {
  it("snapshotItems_StocksAndGeneric_ListsAll", () => {
    expect(snapshotItems(snap("d", [["a", 10]], [["c1", "c", 5]]))).toEqual([
      { goalId: "a", value: 10 },
      { goalId: "c", assetId: "c1", value: 5 },
    ]);
  });
  it("snapshotItems_Legacy_ReturnsNull", () => {
    expect(snapshotItems({ id: "l", date: "d", timestamp: "t", totalMarketValue: 1, totalCostBasis: 1, positionsSummary: "", note: "" })).toBeNull();
  });
});

describe("buildTagHistory", () => {
  const snapshots = [snap("2026-11-01", [["a", 100], ["b", 50]], [["c1", "c", 7], ["c2", "c", 1000]])];
  const current: TagItem[] = [
    { goalId: "a", value: 120 },
    { goalId: "b", value: 60 },
    { goalId: "c", assetId: "c1", value: 9 },
    { goalId: "c", assetId: "c2", value: 1000 },
  ];

  it("buildTagHistory_TwoTags_TotalCountsEachItemOnce", () => {
    const pts = buildTagHistory(snapshots, goals, assets, current, ["x", "y"], "all", "2026-12-08");
    expect(pts[0][TOTAL_KEY]).toBe(150);
    expect(pts[0][tagKey("x")]).toBe(100);
    expect(pts[0][tagKey("y")]).toBe(150);
    expect(pts[1]).toMatchObject({ live: true, [TOTAL_KEY]: 180 });
  });

  it("buildTagHistory_AssetOwnTag_IncludesOnlyThatAsset", () => {
    const pts = buildTagHistory(snapshots, goals, assets, current, ["own"], "all", "2026-12-08");
    expect(pts[0][TOTAL_KEY]).toBe(7);
    expect(pts[1][TOTAL_KEY]).toBe(9);
  });

  it("buildTagHistory_NoTags_SumsEverything", () => {
    expect(buildTagHistory(snapshots, goals, assets, current, [], "all", "2026-12-08")[0][TOTAL_KEY]).toBe(1157);
  });

  it("buildTagHistory_MissingRateInSelection_SkipsLivePoint", () => {
    const cur = current.map((i) => (i.assetId === "c1" ? { ...i, value: null } : i));
    expect(buildTagHistory(snapshots, goals, assets, cur, ["own"], "all", "2026-12-08").some((p) => p.live)).toBe(false);
  });

  it("buildTagHistory_MissingRateOutsideSelection_KeepsLivePoint", () => {
    const cur = current.map((i) => (i.assetId === "c1" ? { ...i, value: null } : i));
    expect(buildTagHistory(snapshots, goals, assets, cur, ["x"], "all", "2026-12-08").some((p) => p.live)).toBe(true);
  });
});

describe("currentItems", () => {
  it("currentItems_ForeignWithoutRate_ValueNull", () => {
    const items = currentItems({
      assets: [{ ticker: "V", shares: 2, avgBuyPrice: 1, marketPrice: 10, goalId: "a" }],
      genericAssets: [{ ...asset("u", "a"), currency: "UAH" }],
      fx: null,
    });
    expect(items).toEqual([
      { goalId: "a", value: 20 },
      { goalId: "a", assetId: "u", value: null },
    ]);
  });
});
