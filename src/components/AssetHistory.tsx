import { runningBalances, sortNewestFirst, syncStatus, entriesForAsset } from "../domain/ledger";
import type { GenericAsset, LedgerEntry, LedgerKind } from "../domain/types";

export const KIND_LABEL: Record<LedgerKind, string> = {
  initial: "Початковий залишок",
  deposit: "Внесок",
  adjustment: "Коригування",
  transfer: "Переказ",
};

export const KIND_DOT: Record<LedgerKind, string> = {
  initial: "bg-slate-500",
  deposit: "bg-emerald-500",
  adjustment: "bg-amber-400",
  transfer: "bg-sky-400",
};

const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
export const signedAmount = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${fmt(Math.abs(n))}`;

export function formatStamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function entryTitle(e: LedgerEntry): string {
  if (e.kind !== "transfer") return KIND_LABEL[e.kind];
  const other = e.counterAssetName ?? "";
  return e.amount < 0 ? `Переказ у ${other}` : `Переказ з ${other}`;
}

/** Стрічка операцій одного активу (А1) з перевіркою, що сума активу збігається з журналом. */
export function AssetHistory({ asset, ledger, onReconcile }: { asset: GenericAsset; ledger: LedgerEntry[]; onReconcile: () => void }) {
  const entries = sortNewestFirst(entriesForAsset(ledger, asset.id));
  const balances = runningBalances(ledger, asset.id);
  const { inSync, diff } = syncStatus(asset, ledger);

  return (
    <div className="space-y-3">
      {inSync ? (
        <div className="text-[11px] text-emerald-300 bg-emerald-950/40 border border-emerald-900/60 rounded-lg px-3 py-2">✓ Сума активу збігається з журналом</div>
      ) : (
        <div className="text-[11px] text-amber-300 bg-amber-950/40 border border-amber-800/60 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
          <span>⚠️ Сума активу відрізняється від журналу на {signedAmount(diff)} {asset.currency}</span>
          <button type="button" onClick={onReconcile} className="bg-amber-600 text-white font-bold rounded px-2.5 py-1 shrink-0">Записати</button>
        </div>
      )}
      <ol className="relative ml-1.5 pl-5 space-y-3 before:absolute before:left-[3px] before:top-1.5 before:bottom-1.5 before:w-0.5 before:bg-slate-700">
        {entries.map((e) => (
          <li key={e.id} className="relative">
            <span className={`absolute -left-5 top-1.5 w-2 h-2 rounded-full ring-2 ring-slate-900 ${KIND_DOT[e.kind]}`} />
            <div className="flex justify-between gap-2 text-sm font-bold text-white">
              <span className="min-w-0 truncate">{entryTitle(e)}</span>
              <span className={`shrink-0 ${e.amount < 0 ? "text-rose-300" : e.kind === "initial" ? "text-white" : "text-emerald-300"}`}>
                {e.kind === "initial" ? fmt(e.amount) : signedAmount(e.amount)} {e.currency}
              </span>
            </div>
            <div className="text-[11px] text-slate-500">
              {formatStamp(e.createdAt)}
              {e.updatedAt !== e.createdAt && ` · змінено ${formatStamp(e.updatedAt)}`}
              {` · залишок ${fmt(balances.get(e.id) ?? 0)}`}
              {e.kind === "transfer" && e.fxRate && e.fxRate !== 1 && ` · курс ${+e.fxRate.toFixed(4)}`}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
