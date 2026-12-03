import { useMemo, useState } from "react";
import type { FxCache } from "../domain/currency";
import { crossRate, planTransfer, round2, type TransferError } from "../domain/ledger";
import type { GenericAsset, LedgerEntry } from "../domain/types";
import { FormActions, Select, Sheet, formInput, formLabel } from "./rowKit";

export interface TransferSlice {
  genericAssets: GenericAsset[];
  ledger: LedgerEntry[];
}

interface Props {
  genericAssets: GenericAsset[];
  ledger: LedgerEntry[];
  fx: FxCache | null;
  fromId: string;
  onCommit: (fn: (slice: TransferSlice) => TransferSlice) => void;
  onDone: (message: string) => void;
  onClose: () => void;
}

const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });

const ERRORS: Record<TransferError, string> = {
  same: "Обери два різні активи",
  missing: "Актив не знайдено",
  amount: "Сума має бути більшою за нуль (в одній валюті суми однакові)",
  funds: "Недостатньо коштів на активі списання",
  rate: "Немає курсу для цих валют: введи суму зарахування вручну",
};

/** Переказ між «іншими активами»: зменшує «звідки», збільшує «куди», пише дві зв'язані операції в журнал. */
export function TransferSheet({ genericAssets, ledger, fx, fromId, onCommit, onDone, onClose }: Props) {
  const [from, setFrom] = useState(fromId);
  const [to, setTo] = useState(() => genericAssets.find((a) => a.id !== fromId)?.id ?? "");
  const [amount, setAmount] = useState("");
  const [received, setReceived] = useState<string | null>(null);

  const a = genericAssets.find((x) => x.id === from);
  const b = genericAssets.find((x) => x.id === to);
  const rate = a && b ? crossRate(a.currency, b.currency, fx?.rates) : null;
  const sameCurrency = !!a && !!b && a.currency === b.currency;
  const out = Number(amount);
  const auto = rate !== null && Number.isFinite(out) ? round2(out * rate) : null;
  const gotText = received ?? (auto !== null && out > 0 ? String(auto) : "");
  const got = Number(gotText);

  const plan = useMemo(
    () => planTransfer({ fromId: from, toId: to, amount: out, received: gotText === "" ? undefined : got }, genericAssets, ledger, fx?.rates),
    [from, to, out, gotText, got, genericAssets, ledger, fx],
  );
  const options = genericAssets.map((x) => ({ value: x.id, label: `${x.name} · ${fmt(x.amount)} ${x.currency}` }));
  const touched = amount !== "";

  const submit = () => {
    if (!plan.ok || !a || !b) return;
    onCommit((s) => {
      const res = planTransfer({ fromId: from, toId: to, amount: out, received: got }, s.genericAssets, s.ledger, fx?.rates);
      return res.ok ? { genericAssets: res.genericAssets, ledger: res.ledger } : s;
    });
    onDone(`⇄ ${fmt(out)} ${a.currency} → ${b.name}: ${fmt(got)} ${b.currency}`);
    onClose();
  };

  const reset = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setReceived(null);
  };

  return (
    <Sheet title="⇄ Переказ" onClose={onClose}>
      <div className="space-y-2">
        <label className="block">
          <span className={formLabel}>Звідки</span>
          <Select value={from} onChange={reset(setFrom)} options={options} />
        </label>
        <label className="block">
          <span className={formLabel}>Куди</span>
          <Select value={to} onChange={reset(setTo)} options={options} />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label>
            <span className={formLabel}>Сума списання{a ? `, ${a.currency}` : ""}</span>
            <input type="number" inputMode="decimal" step="0.01" min="0" value={amount} onChange={(e) => reset(setAmount)(e.target.value)} className={formInput} />
          </label>
          <label>
            <span className={formLabel}>Буде зараховано{b ? `, ${b.currency}` : ""}</span>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              value={sameCurrency ? amount : gotText}
              disabled={sameCurrency}
              onChange={(e) => setReceived(e.target.value)}
              className={`${formInput} disabled:opacity-60`}
            />
          </label>
        </div>
        {a && b && !sameCurrency && (
          <p className="text-[11px] text-slate-500">
            {rate !== null
              ? `Курс: 1 ${a.currency} = ${+rate.toFixed(4)} ${b.currency}${received !== null ? " · суму зарахування змінено вручну (наприклад, комісія)" : ""}`
              : "Курсу немає, тому суму зарахування потрібно ввести вручну"}
          </p>
        )}
        {plan.ok && a && b ? (
          <div className="text-[11px] text-slate-400 bg-slate-950 border border-dashed border-slate-700 rounded-lg px-3 py-2 space-y-0.5">
            <div>
              {a.name}: <b className="text-white">{fmt(a.amount)}</b> → <b className="text-rose-300">{fmt(plan.genericAssets.find((x) => x.id === a.id)!.amount)} {a.currency}</b>
            </div>
            <div>
              {b.name}: <b className="text-white">{fmt(b.amount)}</b> → <b className="text-emerald-300">{fmt(plan.genericAssets.find((x) => x.id === b.id)!.amount)} {b.currency}</b>
            </div>
          </div>
        ) : (
          touched && <p className="text-[11px] text-amber-300">⚠️ {ERRORS[plan.ok ? "amount" : plan.error]}</p>
        )}
        <FormActions saveDisabled={!plan.ok} onSave={submit} onCancel={onClose} />
      </div>
    </Sheet>
  );
}
