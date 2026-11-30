import { useState } from "react";
import { sortNewestFirst } from "../domain/ledger";
import type { GenericAsset, LedgerEntry, LedgerKind } from "../domain/types";
import { KIND_DOT, KIND_LABEL, entryTitle, formatStamp, signedAmount } from "./AssetHistory";
import { Select } from "./rowKit";

const PAGE = 30;
const ALL = "all";
const FILTERS: { id: LedgerKind | typeof ALL; label: string }[] = [
  { id: ALL, label: "Усі" },
  { id: "deposit", label: "Внески" },
  { id: "transfer", label: "Перекази" },
  { id: "adjustment", label: "Коригування" },
  { id: "initial", label: "Початкові" },
];

/** Спільний журнал руху коштів по всіх «інших активах» (А2): фільтри за активом і типом, групування за днями. */
export function LedgerPanel({ ledger, genericAssets }: { ledger: LedgerEntry[]; genericAssets: GenericAsset[] }) {
  const [kind, setKind] = useState<LedgerKind | typeof ALL>(ALL);
  const [assetId, setAssetId] = useState(ALL);
  const [shown, setShown] = useState(PAGE);

  const nameOf = (e: LedgerEntry) => genericAssets.find((a) => a.id === e.assetId)?.name ?? e.assetName ?? "—";
  const filtered = sortNewestFirst(ledger).filter((e) => (kind === ALL || e.kind === kind) && (assetId === ALL || e.assetId === assetId));
  const visible = filtered.slice(0, shown);
  const days: { day: string; items: LedgerEntry[] }[] = [];
  for (const e of visible) {
    const day = e.createdAt.slice(0, 10).split("-").reverse().join(".");
    const last = days[days.length - 1];
    if (last && last.day === day) last.items.push(e);
    else days.push({ day, items: [e] });
  }
  const options = [{ value: ALL, label: "Усі активи" }, ...genericAssets.map((a) => ({ value: a.id, label: a.name }))];

  return (
    <div className="bg-slate-900 border border-slate-800 p-5 sm:p-6 rounded-2xl shadow-lg space-y-4">
      <div>
        <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
          <span>🕘</span> Журнал операцій
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">Внески, перекази та коригування сум по «інших активах». Переказ записується двома рядками, які позначені однаково.</p>
      </div>

      <div className="flex flex-wrap gap-2 items-start">
        <div className="flex flex-wrap gap-1.5 flex-1 min-w-0">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={kind === f.id}
              onClick={() => { setKind(f.id); setShown(PAGE); }}
              className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${kind === f.id ? "bg-emerald-950 text-emerald-300 border-emerald-700" : "bg-slate-800 text-slate-400 border-slate-700"}`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <Select className="w-full sm:w-48" value={assetId} onChange={(v) => { setAssetId(v); setShown(PAGE); }} options={options} />
      </div>

      {days.length === 0 && <div className="py-4 text-center text-slate-500 text-xs">Операцій ще немає</div>}
      {days.map(({ day, items }) => (
        <div key={day}>
          <div className="text-[10px] uppercase tracking-wide text-slate-500 mb-1">{day}</div>
          <ul className="divide-y divide-slate-800/60">
            {items.map((e) => (
              <li key={e.id} className={`py-2 flex items-center gap-3 ${e.transferId ? "border-l-2 border-sky-500/60 pl-2" : ""}`}>
                <span className={`w-2 h-2 rounded-full shrink-0 ${KIND_DOT[e.kind]}`} aria-label={KIND_LABEL[e.kind]} />
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-bold text-white truncate">{nameOf(e)}</span>
                  <span className="block text-[11px] text-slate-500 truncate">
                    {entryTitle(e)} · {formatStamp(e.createdAt).slice(11)}
                  </span>
                </span>
                <span className={`text-sm font-bold whitespace-nowrap ${e.amount < 0 ? "text-rose-300" : e.kind === "initial" ? "text-slate-300" : "text-emerald-300"}`}>
                  {e.kind === "initial" ? e.amount.toLocaleString("en-US", { maximumFractionDigits: 2 }) : signedAmount(e.amount)} {e.currency}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {filtered.length > shown && (
        <button type="button" onClick={() => setShown(shown + PAGE)} className="w-full text-xs font-bold text-sky-300 bg-slate-800 border border-slate-700 rounded-lg py-2">
          Показати ще ({filtered.length - shown})
        </button>
      )}
    </div>
  );
}
