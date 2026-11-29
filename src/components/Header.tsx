import type { ChangeEvent } from "react";
import type { FireProgress, FireRules, PortfolioTotals } from "../domain/calc";
import { signed, usd } from "../domain/format";
import type { SaveStatus } from "../hooks/useFireState";
import type { PriceStatus } from "../hooks/useStockPrices";
import { locale, t } from "../i18n";
import { LanguageSwitch } from "./LanguageSwitch";

interface Props {
  rules: FireRules;
  totals: PortfolioTotals;
  wealth: number | null;
  fireAvailable: boolean;
  progress: FireProgress;
  status: SaveStatus;
  priceStatus: PriceStatus;
  storageLabel: string;
  onExport: () => void;
  onImport: (file: File) => void;
}

function StatusBadge({ status, label }: { status: SaveStatus; label: string }) {
  const base = "text-xs font-bold px-3 py-1 rounded-full border flex items-center gap-1.5";
  if (status.kind === "saving") {
    return <span className={`${base} bg-amber-950 text-amber-300 border-amber-700 animate-pulse`}>{t("⏳ Збереження...")}</span>;
  }
  if (status.kind === "error") {
    return <span className={`${base} bg-rose-950 text-rose-300 border-rose-700`}>{t("⚠️ Помилка збереження")}</span>;
  }
  const time = status.kind === "saved" ? ` • ${status.at.toLocaleTimeString(locale())}` : "";
  return <span className={`${base} bg-slate-800 text-slate-300 border-slate-700`}>💾 {label}{time}</span>;
}

export function Header({ rules, totals, wealth, fireAvailable, progress, status, priceStatus, storageLabel, onExport, onImport }: Props) {
  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onImport(file);
    e.target.value = "";
  };
  const onTrack = progress.deltaToPlan >= 0;
  const stockPnl = totals.totalMarketValue - totals.totalCostBasis;
  const stockPnlPct = totals.totalCostBasis > 0 ? (stockPnl / totals.totalCostBasis) * 100 : 0;
  const btn =
    "flex-1 sm:flex-none justify-center inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold px-3.5 py-2 rounded-xl transition";

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xl space-y-4">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
              <span>🚀</span> {t("FIRE & IBKR Капітал")}
            </h1>
            <span
              className={`text-xs font-bold px-3 py-1 rounded-full border ${
                !fireAvailable
                  ? "bg-slate-800 text-amber-300 border-amber-800"
                  : onTrack
                    ? "bg-emerald-950 text-emerald-400 border-emerald-800"
                    : "bg-amber-950 text-amber-400 border-amber-800"
              }`}
            >
              {!fireAvailable
                ? t("⚠️ FIRE недоступний (немає курсу)")
                : onTrack
                  ? t("🟢 ON TRACK (+${amount} до плану)", { amount: usd(progress.deltaToPlan) })
                  : t("🟡 ВІДСТАВАННЯ (-${amount} від плану)", { amount: usd(Math.abs(progress.deltaToPlan)) })}
            </span>
            <StatusBadge status={status} label={storageLabel} />
            <PriceBadge status={priceStatus} />
          </div>
          <p className="text-slate-400 text-xs sm:text-sm mt-1">
            {t("План:")} <b className="text-slate-200">{t("${amount}/міс", { amount: rules.mandatoryMonthlySave })}</b> • {t("Модель:")}{" "}
            <b className="text-emerald-400">
              {t("{growth}% ріст + {div}% див ({total}%)", { growth: +(rules.growthDecimal * 100).toFixed(2), div: +(rules.divDecimal * 100).toFixed(2), total: (rules.totalAnnualReturn * 100).toFixed(1) })}
            </b>{" "}
            • {t("Ціль:")}{" "}
            <b className="text-white">
              {t("${amount}/міс", { amount: rules.targetMonthlyPassive })} (${usd(rules.targetFireCapital)})
            </b>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <button type="button" onClick={onExport} className={btn} title={t("Завантажити резервну копію JSON")}>
            <span>📥</span> {t("Експорт JSON")}
          </button>
          <label className={`${btn} cursor-pointer`} title={t("Відновити дані з JSON файлу")}>
            <span>📤</span> {t("Імпорт JSON")}
            <input type="file" accept=".json" onChange={onFile} className="hidden" />
          </label>
          <LanguageSwitch />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <Kpi label={t("Вкладено своїх (Cost Basis)")} value={`$${usd(totals.totalCostBasis)}`} className="text-slate-200" />
        <Kpi label={t("Ринкова вартість IBKR")} value={`$${usd(totals.totalMarketValue)}`} className="text-emerald-400" />
        <Kpi
          label={t("Чистий приріст ринку (P&L)")}
          value={`${signed(stockPnl)}$${usd(stockPnl)} (${stockPnlPct.toFixed(1)}%)`}
          className={stockPnl >= 0 ? "text-emerald-400" : "text-rose-400"}
        />
        <Kpi label={t("План на сьогодні (On-Track)")} value={`$${usd(progress.plannedCapital)}`} className="text-indigo-400" />
        <Kpi label={t("Загальні статки (всі активи)")} value={wealth === null ? t("— (немає курсу)") : `$${usd(wealth)}`} className="text-sky-400" />
      </div>
    </div>
  );
}

function PriceBadge({ status }: { status: PriceStatus }) {
  const base = "text-xs font-bold px-3 py-1 rounded-full border flex items-center gap-1.5";
  if (status.loading) {
    return <span className={`${base} bg-indigo-950 text-indigo-300 border-indigo-800 animate-pulse`}>{t("🌐 Оновлюю ціни…")}</span>;
  }
  if (status.failed.length) {
    return (
      <span className={`${base} bg-amber-950 text-amber-300 border-amber-800`} title={status.failReason}>
        {t("⚠️ Старі ціни: {list}", { list: status.failed.join(", ") })}
      </span>
    );
  }
  if (!status.updatedAt) return null;
  const time = status.updatedAt.toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" });
  return <span className={`${base} bg-slate-800 text-slate-300 border-slate-700`}>{t("🌐 Ціни на {time}", { time })}</span>;
}

function Kpi({ label, value, className }: { label: string; value: string; className: string }) {
  return (
    <div className="bg-slate-950/70 border border-slate-800/80 p-3 rounded-xl">
      <span className="text-[11px] text-slate-400 block">{label}</span>
      <span className={`text-base sm:text-lg font-bold ${className}`}>{value}</span>
    </div>
  );
}
