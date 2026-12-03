import { describe, expect, it } from "vitest";
import type { FxRates } from "./currency";
import {
  adjustmentEntry,
  crossRate,
  depositEntries,
  ensureInitialEntries,
  ledgerBalance,
  normalizeLedger,
  planTransfer,
  reconcileEntry,
  runningBalances,
  syncStatus,
} from "./ledger";
import type { Deposit, GenericAsset } from "./types";

const t0 = new Date("2026-11-01T10:00:00.000Z");
const t1 = new Date("2026-11-02T10:00:00.000Z");
const rates: FxRates = { UAH: { rate: 40, date: "2026-11-01" }, EUR: { rate: 0.8, date: "2026-11-01" } };

const asset = (id: string, currency: GenericAsset["currency"], amount: number): GenericAsset => ({
  id,
  name: id,
  currency,
  amount,
  goalId: "fire",
  createdAt: t0.toISOString(),
  updatedAt: t0.toISOString(),
});

describe("ensureInitialEntries", () => {
  it("ensureInitialEntries_AssetWithoutEntries_AddsOpeningBalanceEqualToAmount", () => {
    const ledger = ensureInitialEntries([asset("a", "USD", 100)], []);
    expect(ledger).toHaveLength(1);
    expect(ledger[0]).toMatchObject({ kind: "initial", assetId: "a", amount: 100 });
  });

  it("ensureInitialEntries_CalledTwice_IsIdempotent", () => {
    const once = ensureInitialEntries([asset("a", "USD", 100)], []);
    expect(ensureInitialEntries([asset("a", "USD", 100)], once)).toBe(once);
  });

  it("ensureInitialEntries_AssetWithEntries_IsLeftAlone", () => {
    const once = ensureInitialEntries([asset("a", "USD", 100)], []);
    const twice = ensureInitialEntries([asset("a", "USD", 100), asset("b", "USD", 5)], once);
    expect(twice.filter((e) => e.assetId === "a")).toHaveLength(1);
    expect(twice.filter((e) => e.assetId === "b")).toHaveLength(1);
  });
});

describe("sync", () => {
  it("syncStatus_BalanceEqualsLedgerSum_InSync", () => {
    const a = asset("a", "USD", 100);
    expect(syncStatus(a, ensureInitialEntries([a], [])).inSync).toBe(true);
  });

  it("syncStatus_AmountChangedWithoutEntry_ReportsDiff", () => {
    const a = asset("a", "USD", 100);
    const ledger = ensureInitialEntries([a], []);
    expect(syncStatus({ ...a, amount: 130 }, ledger)).toEqual({ inSync: false, diff: 30 });
  });

  it("reconcileEntry_Mismatch_WritesAdjustmentThatRestoresSync", () => {
    const a = { ...asset("a", "USD", 100), amount: 130 };
    const ledger = ensureInitialEntries([asset("a", "USD", 100)], []);
    const fix = reconcileEntry(a, ledger, t1);
    expect(fix).toMatchObject({ kind: "adjustment", amount: 30 });
    expect(syncStatus(a, [...ledger, fix!]).inSync).toBe(true);
  });

  it("reconcileEntry_InSync_ReturnsNull", () => {
    const a = asset("a", "USD", 100);
    expect(reconcileEntry(a, ensureInitialEntries([a], []))).toBeNull();
  });
});

describe("adjustmentEntry", () => {
  it("adjustmentEntry_AmountDecreased_NegativeDelta", () => {
    const before = asset("a", "USD", 100);
    expect(adjustmentEntry(before, { ...before, amount: 70 }, t1)).toMatchObject({ kind: "adjustment", amount: -30, createdAt: t1.toISOString() });
  });

  it("adjustmentEntry_OnlyNameChanged_ReturnsNull", () => {
    const before = asset("a", "USD", 100);
    expect(adjustmentEntry(before, { ...before, name: "x" })).toBeNull();
  });
});

describe("planTransfer", () => {
  const list = [asset("uah", "UAH", 4000), asset("usd", "USD", 10), asset("usd2", "USD", 0)];
  const ledger = ensureInitialEntries(list, []);

  it("planTransfer_CrossCurrency_MovesAmountByRateAndLinksBothLegs", () => {
    const res = planTransfer({ fromId: "uah", toId: "usd", amount: 400 }, list, ledger, rates, t1);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.received).toBe(10);
    expect(res.genericAssets.find((a) => a.id === "uah")?.amount).toBe(3600);
    expect(res.genericAssets.find((a) => a.id === "usd")?.amount).toBe(20);
    const legs = res.ledger.filter((e) => e.kind === "transfer");
    expect(legs).toHaveLength(2);
    expect(legs[0].transferId).toBe(legs[1].transferId);
    expect(legs.map((l) => l.amount)).toEqual([-400, 10]);
    expect(legs[0]).toMatchObject({ counterAssetId: "usd", fxRate: 0.025 });
  });

  it("planTransfer_AfterTransfer_BothAssetsStayInSyncWithLedger", () => {
    const res = planTransfer({ fromId: "uah", toId: "usd", amount: 400 }, list, ledger, rates, t1);
    if (!res.ok) throw new Error("expected ok");
    for (const a of res.genericAssets) expect(syncStatus(a, res.ledger).inSync).toBe(true);
  });

  it("planTransfer_ManualReceived_OverridesRate", () => {
    const res = planTransfer({ fromId: "uah", toId: "usd", amount: 400, received: 9.5 }, list, ledger, rates, t1);
    expect(res.ok && res.received).toBe(9.5);
  });

  it("planTransfer_SameCurrency_RequiresEqualAmounts", () => {
    expect(planTransfer({ fromId: "usd", toId: "usd2", amount: 5, received: 4 }, list, ledger, null)).toEqual({ ok: false, error: "amount" });
    expect(planTransfer({ fromId: "usd", toId: "usd2", amount: 5 }, list, ledger, null).ok).toBe(true);
  });

  it("planTransfer_SameAsset_Rejected", () => {
    expect(planTransfer({ fromId: "usd", toId: "usd", amount: 1 }, list, ledger, rates)).toEqual({ ok: false, error: "same" });
  });

  it("planTransfer_MoreThanBalance_RejectedAsFunds", () => {
    expect(planTransfer({ fromId: "usd", toId: "usd2", amount: 11 }, list, ledger, rates)).toEqual({ ok: false, error: "funds" });
  });

  it("planTransfer_NonPositiveAmount_Rejected", () => {
    expect(planTransfer({ fromId: "usd", toId: "usd2", amount: 0 }, list, ledger, rates)).toEqual({ ok: false, error: "amount" });
  });

  it("planTransfer_MissingRateAndNoManualAmount_RejectedAsRate", () => {
    expect(planTransfer({ fromId: "uah", toId: "usd", amount: 400 }, list, ledger, null)).toEqual({ ok: false, error: "rate" });
  });

  it("planTransfer_BetweenDifferentGoals_IsAllowed", () => {
    const goals = [{ ...asset("a", "USD", 10), goalId: "fire" }, { ...asset("b", "USD", 0), goalId: "trip" }];
    expect(planTransfer({ fromId: "a", toId: "b", amount: 5 }, goals, ensureInitialEntries(goals, []), null).ok).toBe(true);
  });
});

describe("crossRate", () => {
  it("crossRate_UahToEur_GoesThroughUsd", () => {
    expect(crossRate("UAH", "EUR", rates)).toBeCloseTo(0.02, 10);
  });
  it("crossRate_MissingRate_ReturnsNull", () => {
    expect(crossRate("GBP", "USD", rates)).toBeNull();
  });
});

describe("runningBalances", () => {
  it("runningBalances_Chronological_AccumulatesAmounts", () => {
    const a = asset("a", "USD", 100);
    const ledger = ensureInitialEntries([a], []);
    const adj = adjustmentEntry(a, { ...a, amount: 70 }, t1)!;
    const map = runningBalances([...ledger, adj], "a");
    expect(map.get("init-a")).toBe(100);
    expect(map.get(adj.id)).toBe(70);
  });
});

describe("depositEntries", () => {
  it("depositEntries_GenericItems_BecomeDepositEntries", () => {
    const a = asset("a", "USD", 150);
    const deposit = {
      timestamp: t1.toISOString(),
      items: [
        { kind: "stock", ticker: "VOO", shares: 1, price: 1, usd: 1, fire: true },
        { kind: "generic", assetId: "a", name: "a", currency: "USD", amount: 50, usd: 50, fire: true },
      ],
    } as unknown as Deposit;
    const entries = depositEntries(deposit, [a]);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ kind: "deposit", assetId: "a", amount: 50, createdAt: t1.toISOString() });
    expect(ledgerBalance(entries, "a")).toBe(50);
  });
});

describe("normalizeLedger", () => {
  it("normalizeLedger_GarbageAndValidRows_KeepsOnlyValid", () => {
    const rows = normalizeLedger([
      null,
      { id: "x" },
      { id: "e1", assetId: "a", kind: "deposit", currency: "USD", amount: "5", createdAt: t0.toISOString() },
      { id: "e2", assetId: "a", kind: "bogus", currency: "USD", amount: 5, createdAt: t0.toISOString() },
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: "e1", amount: 5, updatedAt: t0.toISOString() });
  });
  it("normalizeLedger_NotAnArray_ReturnsEmpty", () => {
    expect(normalizeLedger(undefined)).toEqual([]);
  });
});
