import { useState } from "react";
import type { FireProgress, FireRules, PortfolioTotals } from "../domain/calc";
import { formatDaysAndHours, getBillCoverage, getTimeBuyer } from "../domain/calc";
import { usd } from "../domain/format";
import { useDragReorder } from "./dragReorder";
import { locale, t } from "../i18n";

interface Props {
  rules: FireRules;
  totals: PortfolioTotals;
  staticCapital: number;
  progress: FireProgress;
}

export function FireWidgets({ rules, totals, staticCapital, progress }: Props) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <FireGoalWidget rules={rules} progress={progress} />
      <CrossoverWidget rules={rules} progress={progress} />
      <TimeBuyerWidget rules={rules} totals={totals} staticCapital={staticCapital} />
    </div>
  );
}

function FireGoalWidget({ rules, progress }: Pick<Props, "rules" | "progress">) {
  return (
    <div className="lg:col-span-4 bg-slate-900 border border-slate-800 p-5 rounded-2xl flex flex-col justify-between shadow-lg">
      <div>
        <div className="flex justify-between items-center text-xs text-slate-400 mb-1">
          <span className="font-medium">{t("🎯 Головна ціль FIRE (${amount})", { amount: usd(rules.targetFireCapital) })}</span>
          <span className="text-emerald-400 font-bold bg-emerald-950/60 border border-emerald-800/60 px-2 py-0.5 rounded-full">
            {progress.firePct.toFixed(2)}%
          </span>
        </div>
        <div className="flex items-baseline gap-2 my-2">
          <span className="text-3xl font-extrabold text-white">${progress.monthlyDividends.toFixed(1)}</span>
          <span className="text-xs text-slate-400">
            {t("/ ${target} міс (див. {pct}%)", { target: rules.targetMonthlyPassive, pct: +(rules.divDecimal * 100).toFixed(2) })}
          </span>
        </div>
        <div className="w-full bg-slate-800 h-3 rounded-full overflow-hidden p-0.5">
          <div
            className="bg-gradient-to-r from-emerald-600 to-emerald-400 h-full rounded-full transition-all duration-500"
            style={{ width: `${progress.firePct}%` }}
          />
        </div>
      </div>
      <div className="mt-4 pt-3 border-t border-slate-800/80 space-y-1.5 text-xs">
        <Row label={t("⏳ Куплено свободи (Runway):")} valueClass="font-bold text-amber-400">
          {t("{months} міс. ({days} дн.)", { months: progress.runwayMonths.toFixed(1), days: progress.runwayDays })}
        </Row>
        <Row label={t("Залишилось до цілі:")} valueClass="font-semibold text-slate-200">
          ${usd(progress.remainingCapital)}
        </Row>
        <Row label={t("Час до фінансової свободи:")} valueClass="font-bold text-emerald-400">
          {t("{years} р. {months} міс. (у {age} р.)", { years: progress.yearsLeft, months: progress.remMonths, age: progress.retireAge.toFixed(1) })}
        </Row>
      </div>
    </div>
  );
}

function CrossoverWidget({ rules, progress }: Pick<Props, "rules" | "progress">) {
  return (
    <div className="lg:col-span-4 bg-slate-900 border border-slate-800 p-5 rounded-2xl flex flex-col justify-between shadow-lg">
      <div>
        <div className="flex justify-between items-center text-xs text-slate-400 mb-1">
          <span className="font-medium">{t("❄️ Точка перелому (${amount})", { amount: usd(rules.crossoverCapital) })}</span>
          <span className="text-sky-400 font-bold bg-sky-950/60 border border-sky-800/60 px-2 py-0.5 rounded-full">
            {progress.crossoverPct.toFixed(1)}%
          </span>
        </div>
        <p className="text-xs text-slate-400 mb-3">{t("Коли портфель сам генерує > ${save}/міс", { save: rules.mandatoryMonthlySave })}</p>
        <div className="space-y-3 text-xs">
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-slate-300">{t("Твій щомісячний внесок із ЗП:")}</span>
              <span className="font-bold text-white">{t("${amount} / міс", { amount: rules.mandatoryMonthlySave })}</span>
            </div>
            <div className="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
              <div className="bg-indigo-500 h-full rounded-full" style={{ width: "100%" }} />
            </div>
          </div>
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-slate-300">{t("Робота твого капіталу зараз:")}</span>
              <span className="font-bold text-sky-400">{t("${amount} / міс", { amount: progress.monthlyTotalGrowth.toFixed(0) })}</span>
            </div>
            <div className="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
              <div
                className="bg-gradient-to-r from-sky-600 to-sky-400 h-full rounded-full transition-all duration-500"
                style={{ width: `${progress.crossoverPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>
      <div className="mt-3 pt-2.5 border-t border-slate-800/80 text-[11px] text-slate-400">
        {progress.leftToCross > 0 ? (
          <>
            {t("🔥 До Точки перелому залишилось накопичити")} <b>${usd(progress.leftToCross)}</b>
          </>
        ) : (
          <>
            🎉 <b>{t("Точку перелому пройдено!")}</b> {t("Портфель генерує більше за твій внесок!")}
          </>
        )}
      </div>
    </div>
  );
}

function TimeBuyerWidget({ rules, totals, staticCapital }: Pick<Props, "rules" | "totals" | "staticCapital">) {
  const [amountText, setAmountText] = useState(() => String(rules.mandatoryMonthlySave));
  const simAmount = Math.max(0, Number(amountText) || 0);
  const tb = getTimeBuyer(rules, totals.totalMarketValue, simAmount, staticCapital);
  const quick =
    "bg-slate-800 hover:bg-slate-700 text-[11px] px-2 py-1.5 rounded-lg font-semibold";

  return (
    <div className="lg:col-span-4 bg-slate-900 border border-amber-500/30 p-5 rounded-2xl flex flex-col justify-between shadow-lg">
      <div>
        <div className="flex justify-between items-center text-xs mb-2">
          <span className="font-bold text-amber-400">{t("⏱️ Калькулятор купівлі часу на пенсії")}</span>
          <span className="text-[11px] text-slate-400">
            {t("${day}/день • ${hour}/год", { day: tb.costPerDay.toFixed(1), hour: tb.costPerHour.toFixed(2) })}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 mb-3">
          <div className="relative flex-1 min-w-[90px]">
            <span className="absolute left-2.5 top-2 text-xs text-slate-400 font-bold">$</span>
            <input
              type="number"
              step={100}
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 focus:border-amber-400 rounded-xl pl-6 pr-2 py-1.5 text-sm font-extrabold text-white focus:outline-none"
            />
          </div>
          <button type="button" onClick={() => setAmountText("100")} className={`${quick} text-slate-200`}>$100</button>
          <button type="button" onClick={() => setAmountText(String(rules.mandatoryMonthlySave))} className={`${quick} text-emerald-300 font-bold`}>{t("${amount} (внесок)", { amount: rules.mandatoryMonthlySave })}</button>
          <button type="button" onClick={() => setAmountText("1000")} className={`${quick} text-slate-200`}>$1,000</button>
          <button
            type="button"
            onClick={() => setAmountText(String(Math.round(totals.totalMarketValue + staticCapital)))}
            className="bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-[11px] px-2 py-1.5 rounded-lg text-amber-300 font-bold"
            title={t("Підставити весь поточний портфель")}
          >
            {t("Весь портфель")}
          </button>
        </div>

        <div className="space-y-2 text-xs bg-slate-950/80 border border-slate-800 p-3 rounded-xl">
          <Row label={t("♾️ Вічно щороку на пенсії:")} valueClass="font-extrabold text-amber-400 text-right">
            {formatDaysAndHours(tb.perpetualDaysPerYear)} {t("/ рік")}
          </Row>
          <Row label={t("🔋 Прямий запас (Runway):")} valueClass="font-bold text-emerald-400 text-right">
            {formatDaysAndHours(tb.directDays)}
          </Row>
          <Row label={t("🚀 Наближає дату FIRE на:")} valueClass="font-bold text-sky-400 text-right">
            {t("-{days} дн. очікування", { days: tb.daysSavedToFire })}
          </Row>
        </div>
      </div>

      <div className="mt-3 pt-2.5 border-t border-slate-800/80">
        <div className="flex justify-between text-[11px] text-slate-400 mb-1">
          <span>{t("Забезпечено портфелем у році:")}</span>
          <span className="text-amber-300 font-bold">
            {formatDaysAndHours(tb.coveredDaysTotal)} {t("із 365 дн. ({pct}%)", { pct: tb.coveredPct.toFixed(1) })}
          </span>
        </div>
        <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
          <div className="bg-amber-400 h-full transition-all duration-500" style={{ width: `${tb.coveredPct}%` }} />
        </div>
      </div>
    </div>
  );
}

function Row({ label, valueClass, children }: { label: string; valueClass: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between items-center gap-2">
      <span className="text-slate-400">{label}</span>
      <span className={valueClass}>{children}</span>
    </div>
  );
}

const formatUsd = (value: number) => (Number.isFinite(value) ? `$${Math.round(value).toLocaleString(locale())}` : "∞");

// Список рахунків, які покриваються дивідендами, з перетягуванням порядку. Показується всередині панелі рівнів.
export function BillsList({
  rules,
  investedCapital,
  order,
  onMove,
}: {
  rules: FireRules;
  investedCapital: number;
  order: number[];
  onMove: (id: number, toIndex: number) => void;
}) {
  const { levels } = getBillCoverage(rules, investedCapital, order);
  const { rowRef, handleProps, rowStyle, draggingIndex } = useDragReorder(levels.length, (from, to) =>
    onMove(levels[from].id, to),
  );

  const onHandleKeyDown = (e: React.KeyboardEvent, id: number, index: number) => {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    onMove(id, index + (e.key === "ArrowUp" ? -1 : 1));
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500">{t("Перетягуй рахунки за ручку зліва: спочатку покривається верхній")}</p>
      <div className="space-y-3">
        {levels.map((b, index) => (
          <div
            key={b.id}
            ref={rowRef(index)}
            style={rowStyle(index)}
            className={`p-3 rounded-xl border flex items-stretch gap-2 select-none ${
              draggingIndex === index ? "shadow-xl shadow-black/50 ring-1 ring-amber-400/60 " : ""
            }${b.unlocked ? "bg-emerald-950/20 border-emerald-800/60" : "bg-slate-950/50 border-slate-800"}`}
          >
            <button
              type="button"
              {...handleProps(index)}
              onKeyDown={(e) => onHandleKeyDown(e, b.id, index)}
              aria-label={t("Змінити порядок рівня «{name}»: перетягни або натисни стрілки вгору/вниз", { name: b.name })}
              className={`self-center shrink-0 w-10 h-12 -ml-1 flex items-center justify-center rounded-lg touch-none hover:bg-slate-800 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400 ${
                draggingIndex === index ? "cursor-grabbing text-amber-400" : "cursor-grab text-slate-400"
              }`}
            >
              <svg width="18" height="24" viewBox="0 0 18 24" fill="currentColor" aria-hidden="true">
                {[5, 12, 19].map((y) => (
                  <g key={y}>
                    <circle cx="5" cy={y} r="2" />
                    <circle cx="13" cy={y} r="2" />
                  </g>
                ))}
              </svg>
            </button>
            <div className="flex-1 min-w-0">
              <div className="flex justify-between items-center text-xs mb-1.5 gap-2">
                <span className={`font-semibold min-w-0 ${b.unlocked ? "text-emerald-300" : "text-slate-200"}`}>
                  {b.icon} {b.name}
                </span>
                <span className={`font-bold text-right ${b.unlocked ? "text-emerald-400" : "text-slate-400"}`}>
                  {b.unlocked ? "✅" : `${b.pct.toFixed(0)}%`} · {t("${cost}/міс дивідендів", { cost: b.billCost })}
                </span>
              </div>
              <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                <div
                  className={`${b.unlocked ? "bg-emerald-500" : "bg-amber-400"} h-full transition-all duration-500`}
                  style={{ width: `${b.pct}%` }}
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-1.5 text-right">
                {t("{have} із {need}", { have: formatUsd(Math.floor(b.investedCapital)), need: formatUsd(b.neededCapital) })}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
