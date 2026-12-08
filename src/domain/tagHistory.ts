import { finish, latestPerDay, type CapitalPeriod } from "./capitalHistory";
import type { Goal, Snapshot } from "./types";

export const TOTAL_KEY = "total";
export const tagKey = (tag: string) => `t:${tag}`;

export type TagPoint = { date: string; live: boolean } & Record<string, number>;

/** Цілі, що мають хоча б один із вибраних хештегів; без вибору — усі цілі. */
export function goalsForTags(goals: Goal[], tags: string[]): Goal[] {
  return tags.length ? goals.filter((g) => g.tags?.some((t) => tags.includes(t))) : goals;
}

/** Вартість у знімку по цілях (акції + інші активи в USD). null — старий знімок без розбивки. */
export function valueByGoal(s: Snapshot): Record<string, number> | null {
  if (!s.stocks || !s.genericAssets) return null;
  const out: Record<string, number> = {};
  for (const x of s.stocks) out[x.goalId] = (out[x.goalId] ?? 0) + x.value;
  for (const x of s.genericAssets) out[x.goalId] = (out[x.goalId] ?? 0) + x.usdValue;
  return out;
}

const sumGoals = (goals: Goal[], values: Record<string, number | null>): number | null => {
  let total = 0;
  for (const g of goals) {
    const v = values[g.id];
    if (v === null) return null;
    total += v ?? 0;
  }
  return total;
};

function pointFor(date: string, live: boolean, goals: Goal[], tags: string[], values: Record<string, number | null>): TagPoint | null {
  const total = sumGoals(goalsForTags(goals, tags), values);
  if (total === null) return null;
  const point = { date, live, [TOTAL_KEY]: total } as unknown as TagPoint;
  for (const t of tags) {
    const v = sumGoals(goals.filter((g) => g.tags?.includes(t)), values);
    if (v === null) return null;
    point[tagKey(t)] = v;
  }
  return point;
}

/**
 * Історія суми коштів по вибраних хештегах: «разом» (унікальні цілі, без подвійного рахунку)
 * і окрема лінія на кожен тег. `current` — поточні баланси цілей як остання точка «зараз».
 */
export function buildTagHistory(
  snapshots: Snapshot[],
  goals: Goal[],
  current: Record<string, number | null>,
  tags: string[],
  period: CapitalPeriod,
  today: string,
): TagPoint[] {
  const points = latestPerDay(snapshots)
    .map((s) => {
      const v = valueByGoal(s);
      return v ? pointFor(s.date, false, goals, tags, v) : null;
    })
    .filter((p): p is TagPoint => p !== null);
  return finish(points, pointFor(today, true, goals, tags, current), period, today);
}
