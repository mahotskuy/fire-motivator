import type { CapitalPeriod } from "./capitalHistory";
import { getGoalBalance } from "./wealth";
import type { AppState, Snapshot } from "./types";

type GoalState = Pick<AppState, "assets" | "genericAssets" | "fx" | "goals">;

export interface GoalSlice {
  id: string;
  name: string;
  // null — немає курсу валюти, суму не можна показувати як нуль
  value: number | null;
}

export interface GoalPoint {
  date: string;
  total: number;
  live: boolean;
}

/** Поточна сума активів у кожній цілі (акції + інші активи в USD) у порядку цілей. */
export function getGoalSlices(state: GoalState): GoalSlice[] {
  return state.goals.map((g) => ({ id: g.id, name: g.name, value: getGoalBalance(g.id, state) }));
}

/** Сума вибраних цілей; порожній вибір означає «усі цілі». null, якщо для якоїсь немає курсу. */
export function sumSelectedGoals(slices: GoalSlice[], selected: ReadonlySet<string>): number | null {
  let total = 0;
  for (const s of slices) {
    if (selected.size > 0 && !selected.has(s.id)) continue;
    if (s.value === null) return null;
    total += s.value;
  }
  return total;
}

const cutoff = (today: string, period: CapitalPeriod): string | null => {
  if (period === "all") return null;
  const months = { "3m": 3, "6m": 6, "1y": 12 }[period];
  const [y, m, d] = today.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 - months, d)).toISOString().slice(0, 10);
};

// Повні знімки зберігають цілі кожної позиції; старі (лише акції без цілей) пропускаються
function snapshotTotal(s: Snapshot, selected: ReadonlySet<string>): number | null {
  if (!s.stocks || !s.genericAssets) return null;
  const take = (goalId: string) => selected.size === 0 || selected.has(goalId);
  const stocks = s.stocks.filter((x) => take(x.goalId)).reduce((a, x) => a + x.value, 0);
  const generic = s.genericAssets.filter((x) => take(x.goalId)).reduce((a, x) => a + x.usdValue, 0);
  return stocks + generic;
}

/** Історія суми вибраних цілей: по точці на день зі знімків плюс поточний стан як остання точка. */
export function buildGoalHistory(
  snapshots: Snapshot[],
  liveTotal: number | null,
  selected: ReadonlySet<string>,
  period: CapitalPeriod,
  today: string,
): GoalPoint[] {
  const latest = new Map<string, Snapshot>();
  for (const s of snapshots) {
    const prev = latest.get(s.date);
    if (!prev || s.timestamp > prev.timestamp) latest.set(s.date, s);
  }
  const byDate = new Map<string, GoalPoint>();
  for (const s of latest.values()) {
    const total = snapshotTotal(s, selected);
    if (total !== null) byDate.set(s.date, { date: s.date, total, live: false });
  }
  if (liveTotal !== null) byDate.set(today, { date: today, total: liveTotal, live: true });
  const cut = cutoff(today, period);
  return [...byDate.values()].filter((p) => !cut || p.date >= cut).sort((a, b) => a.date.localeCompare(b.date));
}
