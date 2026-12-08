import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { getEtfAllocation } from "../domain/allocation";
import type { FireRules } from "../domain/calc";
import { buildCapitalHistory, buildPlanHistory, type CapitalPeriod, type CapitalScope } from "../domain/capitalHistory";
import type { ScaleMode } from "../domain/chartScale";
import { localDateString } from "../domain/deposits";
import { buildGoalHistory, getGoalSlices, sumSelectedGoals, type GoalSlice } from "../domain/goalCapital";
import { signedUsd, usd } from "../domain/format";
import { collectTags } from "../domain/goals";
import { buildTagHistory, currentItems, tagKey, TOTAL_KEY } from "../domain/tagHistory";
import type { AppState, Asset, Snapshot } from "../domain/types";
import type { Wealth } from "../domain/wealth";
import { TimeChart } from "./TimeChart";

// Категоріальна палітра для темної поверхні, перевірена на CVD; порядок фіксований
const PALETTE = ["#3987e5", "#d95926", "#199e70", "#c98500", "#d55181", "#0ca30c", "#9085e9", "#e66767"];
const CAPITAL = PALETTE[0];
const INVESTED = PALETTE[1];
const PLAN = PALETTE[2];
const MAX_SLICES = 6;

const PERIODS: { id: CapitalPeriod; label: string }[] = [
  { id: "3m", label: "3М" },
  { id: "6m", label: "6М" },
  { id: "1y", label: "1Р" },
  { id: "all", label: "Все" },
];
const SCALES: { id: ScaleMode; label: string }[] = [
  { id: "auto", label: "Наближено" },
  { id: "zero", label: "Від $0" },
];
const SCOPES: { id: CapitalScope; label: string }[] = [
  { id: "wealth", label: "Усі статки" },
  { id: "stocks", label: "Лише акції" },
];

function Segmented<T extends string>({ options, value, onChange, label }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex bg-slate-950 border border-slate-800 rounded-xl p-0.5">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${value === o.id ? "bg-slate-700 text-white" : "text-slate-400 hover:text-slate-200"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Card({ title, subtitle, children, actions }: { title: string; subtitle: ReactNode; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xl space-y-4 min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-extrabold text-white">{title}</h2>
          <p className="text-[11px] text-slate-400 mt-0.5">{subtitle}</p>
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "up" | "down" }) {
  const color = tone === "up" ? "text-emerald-400" : tone === "down" ? "text-rose-400" : "text-slate-100";
  return (
    <div className="bg-slate-950/70 border border-slate-800/80 p-3 rounded-xl min-w-0">
      <span className="text-[11px] text-slate-400 block">{label}</span>
      <span className={`block text-sm sm:text-lg font-bold tabular-nums ${color}`}>
        {tone === "up" ? "▲ " : tone === "down" ? "▼ " : ""}
        {value}
      </span>
    </div>
  );
}

const money = (n: number) => `$${usd(n)}`;
const delta = signedUsd;
const tone = (n: number): "up" | "down" => (n >= 0 ? "up" : "down");

function Empty({ children }: { children: ReactNode }) {
  return <div className="text-center text-sm text-slate-400 py-10">{children}</div>;
}

interface Props {
  snapshots: Snapshot[];
  wealth: Wealth;
  assets: Asset[];
  goalState: Pick<AppState, "assets" | "genericAssets" | "fx" | "goals">;
  rules: FireRules;
  onOpenSnapshots: () => void;
}

/** Графіки вкладки Analytics: капітал і вкладене, FIRE-капітал проти плану, розподіл ETF. Період і шкала спільні. */
export function CapitalCharts({ snapshots, wealth, assets, goalState, rules, onOpenSnapshots }: Props) {
  const [period, setPeriod] = useState<CapitalPeriod>("all");
  const [scale, setScale] = useState<ScaleMode>("auto");
  const [scope, setScope] = useState<CapitalScope>("wealth");
  const today = localDateString(new Date());

  const capital = useMemo(() => buildCapitalHistory(snapshots, wealth, scope, period, today), [snapshots, wealth, scope, period, today]);
  const plan = useMemo(() => buildPlanHistory(snapshots, wealth, rules, period, today), [snapshots, wealth, rules, period, today]);
  const allocation = useMemo(() => getEtfAllocation(assets), [assets]);

  const cLast = capital[capital.length - 1];
  const gain = cLast ? cLast.capital - cLast.invested : 0;
  const pLast = plan[plan.length - 1];
  const fewPoints = capital.length < 3;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Фільтри графіків">
        <span className="text-[11px] uppercase tracking-wider text-slate-500 font-bold">Період</span>
        <Segmented label="Період" options={PERIODS} value={period} onChange={setPeriod} />
        <span className="text-[11px] uppercase tracking-wider text-slate-500 font-bold sm:ml-3">Шкала</span>
        <Segmented label="Шкала" options={SCALES} value={scale} onChange={setScale} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Card
          title="📈 Капітал: своє + ринок"
          subtitle={
            <>
              <span style={{ color: INVESTED }}>■</span> вкладено своїх, <span style={{ color: CAPITAL }}>■</span> що додав ринок; верхній край — капітал
              {scope === "wealth" ? ". Інші активи враховано за номіналом" : ""}.
            </>
          }
          actions={<Segmented label="Активи" options={SCOPES} value={scope} onChange={setScope} />}
        >
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <Stat label="Капітал" value={cLast ? money(cLast.capital) : "—"} />
            <Stat label="Вкладено своїх" value={cLast ? money(cLast.invested) : "—"} />
            <Stat label="Приріст ринку" value={cLast ? delta(gain) : "—"} tone={cLast ? tone(gain) : undefined} />
          </div>
          {capital.length === 0 ? (
            <Empty>
              {scope === "wealth" && wealth.combinedWealth === null ? "Немає курсу валют для інших активів — спробуй «Лише акції»." : "У цьому періоді немає даних."}
            </Empty>
          ) : (
            <TimeChart
              points={capital}
              scale={scale}
              ariaLabel="Капітал і вкладені кошти за періодом"
              series={[
                { key: "capital", label: "Капітал", short: "Капітал", color: CAPITAL },
                { key: "invested", label: "Вкладено", short: "Своє", color: INVESTED },
              ]}
              fills={[
                { from: "base", to: "invested", color: INVESTED, opacity: 0.25 },
                { from: "invested", to: "capital", color: CAPITAL, opacity: 0.45 },
              ]}
              footer={(p) => ({ label: "Приріст ринку", value: p.capital - p.invested })}
            />
          )}
        </Card>

        <Card
          title="🎯 FIRE-капітал проти плану"
          subtitle={`Суцільна — твій FIRE-капітал, пунктир — де план каже бути ($${usd(rules.mandatoryMonthlySave)}/міс під ${(rules.totalAnnualReturn * 100).toFixed(1)}%).`}
        >
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <Stat label="FIRE-капітал" value={pLast ? money(pLast.capital) : "—"} />
            <Stat label="План на сьогодні" value={pLast ? money(pLast.plan) : "—"} />
            <Stat
              label={!pLast || pLast.capital >= pLast.plan ? "Випереджаєш" : "Відстаєш"}
              value={pLast ? delta(pLast.capital - pLast.plan) : "—"}
              tone={pLast ? tone(pLast.capital - pLast.plan) : undefined}
            />
          </div>
          {plan.length === 0 ? (
            <Empty>Немає даних FIRE для цього періоду (потрібен курс валют або повні знімки).</Empty>
          ) : (
            <TimeChart
              points={plan}
              scale={scale}
              ariaLabel="FIRE-капітал проти плану"
              series={[
                { key: "capital", label: "FIRE-капітал", short: "Капітал", color: CAPITAL },
                { key: "plan", label: "План", short: "План", color: PLAN, dash: true },
              ]}
              fills={[{ from: "base", to: "capital", color: CAPITAL, opacity: 0.12 }]}
              footer={(p) => ({ label: "Від плану", value: p.capital - p.plan })}
            />
          )}
        </Card>
      </div>

      <TagChart snapshots={snapshots} state={goalState} period={period} scale={scale} today={today} />

      {fewPoints && (
        <p className="text-[11px] text-slate-400">
          Точок поки мало: кожен знімок статків додає точку на графіки.{" "}
          <button type="button" onClick={onOpenSnapshots} className="underline text-sky-300 hover:text-sky-200">
            Зробити знімок
          </button>
        </p>
      )}

      <GoalCapital snapshots={snapshots} goalState={goalState} period={period} scale={scale} today={today} />

      <EtfAllocation slices={allocation} />
    </div>
  );
}

function GoalCapital({
  snapshots,
  goalState,
  period,
  scale,
  today,
}: {
  snapshots: Snapshot[];
  goalState: Props["goalState"];
  period: CapitalPeriod;
  scale: ScaleMode;
  today: string;
}) {
  // Порожній набір = усі цілі; чіпи вмикаються незалежно, тож можна дивитись кілька цілей разом
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const slices = useMemo(() => getGoalSlices(goalState), [goalState.assets, goalState.genericAssets, goalState.fx, goalState.goals]);
  // Видалена ціль не має лишатись у виборі невидимою
  const active = useMemo(() => new Set([...selected].filter((id) => slices.some((s) => s.id === id))), [selected, slices]);
  const total = sumSelectedGoals(slices, active);
  const points = useMemo(() => buildGoalHistory(snapshots, total, active, period, today), [snapshots, total, active, period, today]);
  const last = points[points.length - 1];
  const first = points[0];
  const change = last && first && points.length > 1 ? last.total - first.total : null;

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const label = active.size === 0 ? "усі цілі" : `${active.size} з ${slices.length} цілей`;

  return (
    <Card title="🎯 Статки по цілях" subtitle={`Клік по цілі додає її до вибраних, повторний клік прибирає. Сума і графік покажуть лише вибрані (зараз: ${label}).`}>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Цілі">
        <GoalChip label="Усі" value={sumSelectedGoals(slices, new Set())} pressed={active.size === 0} onClick={() => setSelected(new Set())} />
        {slices.map((s: GoalSlice) => (
          <GoalChip key={s.id} label={s.name} value={s.value} pressed={active.has(s.id)} onClick={() => toggle(s.id)} />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        <Stat label={active.size === 0 ? "Сума всіх цілей" : "Сума вибраних цілей"} value={total === null ? "—" : money(total)} />
        <Stat label="Зміна за період" value={change === null ? "—" : delta(change)} tone={change === null ? undefined : tone(change)} />
      </div>
      {total === null && <p className="text-[11px] text-amber-300">Немає курсу валюти для інших активів у вибраних цілях — суму не можна порахувати.</p>}
      {points.length === 0 ? (
        <Empty>У цьому періоді немає даних по цілях. Зроби знімок статків.</Empty>
      ) : (
        <TimeChart
          points={points}
          scale={scale}
          ariaLabel="Сума активів у вибраних цілях за періодом"
          series={[{ key: "total", label: "Сума", short: "Сума", color: CAPITAL }]}
          fills={[{ from: "base", to: "total", color: CAPITAL, opacity: 0.25 }]}
        />
      )}
    </Card>
  );
}

// Клік додає ціль до вибраних, повторний клік прибирає; вибрана ціль виділена контуром
function GoalChip({ label, value, pressed, onClick }: { label: string; value: number | null; pressed: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs transition min-w-0 ${
        pressed ? "bg-sky-950/70 border-sky-500 text-white" : "bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600"
      }`}
    >
      <span className="font-bold truncate">{label}</span>
      <span className="tabular-nums text-slate-400">{value === null ? "—" : money(value)}</span>
    </button>
  );
}

function EtfAllocation({ slices }: { slices: ReturnType<typeof getEtfAllocation> }) {
  // Понад MAX_SLICES позицій складаються в «Інші», щоб кольори лишались розрізненими
  const shown = slices.length > MAX_SLICES ? slices.slice(0, MAX_SLICES - 1) : slices;
  const rest = slices.slice(shown.length);
  const rows = [
    ...shown.map((s, i) => ({ name: s.ticker, value: s.value, share: s.share, color: PALETTE[i] })),
    ...(rest.length
      ? [{ name: `Інші (${rest.length})`, value: rest.reduce((a, s) => a + s.value, 0), share: rest.reduce((a, s) => a + s.share, 0), color: "#64748b" }]
      : []),
  ];
  const total = slices.reduce((a, s) => a + s.value, 0);

  return (
    <Card title="🧩 Розподіл ETF" subtitle={`Частки позицій за ринковою вартістю · разом ${money(total)}`}>
      {rows.length === 0 ? (
        <Empty>Ще немає позицій в акціях.</Empty>
      ) : (
        <>
          <div className="flex gap-0.5 h-8 rounded-lg overflow-hidden" role="img" aria-label={rows.map((r) => `${r.name} ${Math.round(r.share * 100)}%`).join(", ")}>
            {rows.map((r) => (
              <div
                key={r.name}
                title={`${r.name}: ${money(r.value)} (${Math.round(r.share * 100)}%)`}
                className="flex items-center pl-2 text-[11px] font-bold text-white whitespace-nowrap overflow-hidden"
                style={{ flex: `${r.share} 1 0`, background: r.color, minWidth: 3 }}
              >
                {r.share >= 0.1 ? `${Math.round(r.share * 100)}%` : ""}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1.5 text-xs tabular-nums">
            {rows.map((r) => (
              <div key={r.name} className="grid grid-cols-[10px_1fr_auto_3rem] items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: r.color }} />
                <span className="text-slate-200 font-semibold truncate">{r.name}</span>
                <span className="text-slate-100">{money(r.value)}</span>
                <span className="text-slate-400 text-right">{Math.round(r.share * 100)}%</span>
              </div>
            ))}
          </div>
        </>
      )}
    </Card>
  );
}

function TagChart({
  snapshots,
  state,
  period,
  scale,
  today,
}: {
  snapshots: Snapshot[];
  state: Pick<AppState, "assets" | "genericAssets" | "fx" | "goals">;
  period: CapitalPeriod;
  scale: ScaleMode;
  today: string;
}) {
  const { goals, genericAssets } = state;
  const allTags = useMemo(() => collectTags(goals, genericAssets), [goals, genericAssets]);
  const [picked, setPicked] = useState<string[]>([]);
  // Тег міг зникнути після редагування цілей
  const tags = picked.filter((t) => allTags.includes(t)).slice(0, MAX_SLICES);
  const toggle = (t: string) => setPicked(tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t]);

  const points = useMemo(() => buildTagHistory(snapshots, goals, genericAssets, currentItems(state), tags, period, today), [snapshots, goals, genericAssets, state.assets, state.fx, tags.join("|"), period, today]);
  const last = points[points.length - 1];
  const first = points[0];
  const change = last && first ? Number(last[TOTAL_KEY]) - Number(first[TOTAL_KEY]) : 0;
  const colorOf = (t: string) => PALETTE[tags.indexOf(t) % PALETTE.length];
  const multi = tags.length > 1;

  const series = [
    ...(multi || tags.length === 0 ? [{ key: TOTAL_KEY, label: tags.length ? "Разом (унікальні цілі)" : "Усі цілі", short: "Разом", color: "#e2e8f0", dash: multi }] : []),
    ...tags.map((t) => ({ key: tagKey(t), label: `#${t}`, short: `#${t}`, color: colorOf(t) })),
  ];

  return (
    <Card
      title="🏷️ Кошти за хештегами"
      subtitle="Сума вартості активів із вибраними хештегами (власними та тегами їхньої цілі). Без вибору — усі цілі; кілька тегів — лінія на кожен і пунктир «Разом» без подвійного рахунку."
    >
      <>
          {allTags.length === 0 && <p className="text-[11px] text-slate-400">Додай хештеги до активів чи цілей — тут з'явиться фільтр за ними.</p>}
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Хештеги">
            {allTags.map((t) => {
              const on = tags.includes(t);
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(t)}
                  className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${on ? "text-white" : "bg-slate-800/60 border-slate-700 text-slate-300 hover:border-slate-500"}`}
                  style={on ? { background: `${colorOf(t)}33`, borderColor: colorOf(t) } : undefined}
                >
                  <span style={on ? { color: colorOf(t) } : undefined}>#</span>
                  {t}
                </button>
              );
            })}
            {tags.length > 0 && (
              <button type="button" onClick={() => setPicked([])} className="text-xs text-slate-400 hover:text-slate-200 px-1">
                ✕ скинути
              </button>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <Stat label={tags.length ? "Разом за тегами" : "Усі цілі"} value={last ? money(Number(last[TOTAL_KEY])) : "—"} />
            <Stat label="На початку періоду" value={first ? money(Number(first[TOTAL_KEY])) : "—"} />
            <Stat label="Зміна" value={last ? delta(change) : "—"} tone={last ? tone(change) : undefined} />
          </div>
          {points.length === 0 ? (
            <Empty>Немає даних для цього періоду (потрібні повні знімки й курс валют).</Empty>
          ) : (
            <TimeChart
              points={points}
              scale={scale}
              ariaLabel="Сума коштів за вибраними хештегами"
              series={series}
              fills={tags.length <= 1 ? [{ from: "base", to: tags.length ? tagKey(tags[0]) : TOTAL_KEY, color: tags.length ? colorOf(tags[0]) : CAPITAL, opacity: 0.15 }] : []}
            />
          )}
          {points.length < 3 && <p className="text-[11px] text-slate-400">Історія будується зі знімків статків — чим більше знімків, тим повніша лінія.</p>}
      </>
    </Card>
  );
}
