import { convertToUsd, isCurrency, type Currency, type FxRates } from "./currency";
import { newId } from "./genericAssets";
import type { Deposit, GenericAsset, LedgerEntry, LedgerKind } from "./types";

const EPS = 0.005;

export const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

const LEDGER_KINDS: LedgerKind[] = ["initial", "deposit", "adjustment", "transfer"];

export function normalizeLedger(raw: unknown): LedgerEntry[] {
  if (!Array.isArray(raw)) return [];
  const list: LedgerEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const e = item as Record<string, unknown>;
    if (typeof e.id !== "string" || !e.id || typeof e.assetId !== "string" || !e.assetId) continue;
    if (!LEDGER_KINDS.includes(e.kind as LedgerKind) || !isCurrency(e.currency)) continue;
    const amount = Number(e.amount);
    if (!Number.isFinite(amount) || typeof e.createdAt !== "string" || !e.createdAt) continue;
    const entry: LedgerEntry = {
      id: e.id,
      createdAt: e.createdAt,
      updatedAt: typeof e.updatedAt === "string" && e.updatedAt ? e.updatedAt : e.createdAt,
      kind: e.kind as LedgerKind,
      assetId: e.assetId,
      assetName: typeof e.assetName === "string" ? e.assetName : "",
      currency: e.currency,
      amount,
    };
    if (typeof e.transferId === "string" && e.transferId) entry.transferId = e.transferId;
    if (typeof e.counterAssetId === "string" && e.counterAssetId) entry.counterAssetId = e.counterAssetId;
    if (typeof e.counterAssetName === "string") entry.counterAssetName = e.counterAssetName;
    if (typeof e.fxRate === "number" && Number.isFinite(e.fxRate) && e.fxRate > 0) entry.fxRate = e.fxRate;
    list.push(entry);
  }
  return list;
}

/**
 * Журнал починається з чистого аркуша: кожен актив без записів отримує один запис
 * «Початковий залишок» з поточною сумою. Id і час детерміновані, тож повторний виклик нічого не міняє.
 */
export function ensureInitialEntries(assets: GenericAsset[], ledger: LedgerEntry[]): LedgerEntry[] {
  const known = new Set(ledger.map((e) => e.assetId));
  const added = assets.filter((a) => !known.has(a.id)).map((a) => initialEntry(a, `init-${a.id}`, a.updatedAt));
  return added.length ? [...ledger, ...added] : ledger;
}

function initialEntry(asset: GenericAsset, id: string, at: string): LedgerEntry {
  return {
    id,
    createdAt: at,
    updatedAt: at,
    kind: "initial",
    assetId: asset.id,
    assetName: asset.name,
    currency: asset.currency,
    amount: asset.amount,
  };
}

/** Запис «Початковий залишок» для щойно створеного активу. */
export function openingEntry(asset: GenericAsset): LedgerEntry {
  return initialEntry(asset, newId("led"), asset.createdAt);
}

export function entriesForAsset(ledger: LedgerEntry[], assetId: string): LedgerEntry[] {
  return ledger.filter((e) => e.assetId === assetId);
}

export function ledgerBalance(ledger: LedgerEntry[], assetId: string): number {
  return round2(entriesForAsset(ledger, assetId).reduce((s, e) => s + e.amount, 0));
}

/** diff = залишок активу мінус сума журналу. */
export function syncStatus(asset: GenericAsset, ledger: LedgerEntry[]): { inSync: boolean; diff: number } {
  const diff = round2(asset.amount - ledgerBalance(ledger, asset.id));
  return { inSync: Math.abs(diff) < EPS, diff };
}

/** Новіші вгорі; за однакового часу пізніший запис у масиві вважається новішим. */
export function sortNewestFirst(ledger: LedgerEntry[]): LedgerEntry[] {
  return ledger
    .map((e, i) => ({ e, i }))
    .sort((a, b) => (a.e.createdAt === b.e.createdAt ? b.i - a.i : a.e.createdAt < b.e.createdAt ? 1 : -1))
    .map((x) => x.e);
}

/** Залишок активу після кожного запису (за id запису), у хронологічному порядку. */
export function runningBalances(ledger: LedgerEntry[], assetId: string): Map<string, number> {
  const chrono = sortNewestFirst(entriesForAsset(ledger, assetId)).reverse();
  const out = new Map<string, number>();
  let sum = 0;
  for (const e of chrono) {
    sum = round2(sum + e.amount);
    out.set(e.id, sum);
  }
  return out;
}

/** Запис-коригування, якщо сума активу змінилась. */
export function adjustmentEntry(before: GenericAsset, after: GenericAsset, now: Date = new Date()): LedgerEntry | null {
  const delta = round2(after.amount - before.amount);
  if (Math.abs(delta) < EPS) return null;
  const stamp = now.toISOString();
  return {
    id: newId("led"),
    createdAt: stamp,
    updatedAt: stamp,
    kind: "adjustment",
    assetId: after.id,
    assetName: after.name,
    currency: after.currency,
    amount: delta,
  };
}

/** Записує розбіжність між залишком активу та журналом, щоб суми знову збігались. */
export function reconcileEntry(asset: GenericAsset, ledger: LedgerEntry[], now: Date = new Date()): LedgerEntry | null {
  const { inSync, diff } = syncStatus(asset, ledger);
  if (inSync) return null;
  const stamp = now.toISOString();
  return {
    id: newId("led"),
    createdAt: stamp,
    updatedAt: stamp,
    kind: "adjustment",
    assetId: asset.id,
    assetName: asset.name,
    currency: asset.currency,
    amount: diff,
  };
}

/** Записи для тих рядків внеску, що йдуть в «інші активи». */
export function depositEntries(deposit: Deposit, assets: GenericAsset[]): LedgerEntry[] {
  const entries: LedgerEntry[] = [];
  for (const item of deposit.items) {
    if (item.kind !== "generic") continue;
    const asset = assets.find((a) => a.id === item.assetId);
    entries.push({
      id: newId("led"),
      createdAt: deposit.timestamp,
      updatedAt: deposit.timestamp,
      kind: "deposit",
      assetId: item.assetId,
      assetName: asset?.name ?? item.name,
      currency: item.currency,
      amount: item.amount,
    });
  }
  return entries;
}

/** Курс «одиниць `to` за одиницю `from`» через USD; null, якщо бракує курсу. */
export function crossRate(from: Currency, to: Currency, rates: FxRates | null | undefined): number | null {
  if (from === to) return 1;
  const usd = convertToUsd(1, from, rates);
  if (usd === null) return null;
  const back = convertToUsd(1, to, rates);
  return back === null || back <= 0 ? null : usd / back;
}

export interface TransferInput {
  fromId: string;
  toId: string;
  amount: number;
  // Скільки зараховано на «куди». Якщо не вказано, береться за курсом.
  received?: number;
}

export type TransferError = "same" | "missing" | "amount" | "funds" | "rate";
export type TransferResult =
  | { ok: true; genericAssets: GenericAsset[]; ledger: LedgerEntry[]; received: number }
  | { ok: false; error: TransferError };

export function planTransfer(
  input: TransferInput,
  genericAssets: GenericAsset[],
  ledger: LedgerEntry[],
  rates: FxRates | null | undefined,
  now: Date = new Date(),
): TransferResult {
  if (input.fromId === input.toId) return { ok: false, error: "same" };
  const from = genericAssets.find((a) => a.id === input.fromId);
  const to = genericAssets.find((a) => a.id === input.toId);
  if (!from || !to) return { ok: false, error: "missing" };
  const out = round2(input.amount);
  if (!Number.isFinite(out) || out <= 0) return { ok: false, error: "amount" };
  if (out > from.amount + EPS) return { ok: false, error: "funds" };

  let received: number;
  if (input.received !== undefined) {
    received = round2(input.received);
  } else {
    const rate = crossRate(from.currency, to.currency, rates);
    if (rate === null) return { ok: false, error: "rate" };
    received = round2(out * rate);
  }
  if (!Number.isFinite(received) || received <= 0) return { ok: false, error: "amount" };
  if (from.currency === to.currency && Math.abs(received - out) >= EPS) return { ok: false, error: "amount" };

  const stamp = now.toISOString();
  const transferId = newId("tr");
  const fxRate = received / out;
  const leg = (asset: GenericAsset, counter: GenericAsset, amount: number): LedgerEntry => ({
    id: newId("led"),
    createdAt: stamp,
    updatedAt: stamp,
    kind: "transfer",
    assetId: asset.id,
    assetName: asset.name,
    currency: asset.currency,
    amount,
    transferId,
    counterAssetId: counter.id,
    counterAssetName: counter.name,
    fxRate,
  });

  return {
    ok: true,
    received,
    genericAssets: genericAssets.map((a) => {
      if (a.id === from.id) return { ...a, amount: round2(a.amount - out), updatedAt: stamp };
      if (a.id === to.id) return { ...a, amount: round2(a.amount + received), updatedAt: stamp };
      return a;
    }),
    ledger: [...ledger, leg(from, to, -out), leg(to, from, received)],
  };
}
