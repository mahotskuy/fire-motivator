import { convertToUsd } from "./currency";
import { finish, latestPerDay, type CapitalPeriod } from "./capitalHistory";
import type { AppState, GenericAsset, Goal, Snapshot } from "./types";

export const TOTAL_KEY = "total";
export const tagKey = (tag: string) => `t:${tag}`;

export type TagPoint = { date: string; live: boolean } & Record<string, number>;

/** Одна позиція: акції цілі або інший актив. null у value — немає курсу. */
export interface TagItem {
  goalId: string;
  assetId?: string;
  value: number | null;
}

/** Позиції зі знімка (акції та інші активи). null — старий знімок без розбивки. */
export function snapshotItems(s: Snapshot): TagItem[] | null {
  if (!s.stocks || !s.genericAssets) return null;
  return [
    ...s.stocks.map((x) => ({ goalId: x.goalId, value: x.value })),
    ...s.genericAssets.map((x) => ({ goalId: x.goalId, assetId: x.id, value: x.usdValue })),
  ];
}

/** Поточні позиції: акції (за вартістю) та інші активи в USD (null — немає курсу). */
export function currentItems(state: Pick<AppState, "assets" | "genericAssets" | "fx">): TagItem[] {
  return [
    ...state.assets.map((a) => ({ goalId: a.goalId, value: (Number(a.shares) || 0) * (Number(a.marketPrice) || 0) })),
    ...state.genericAssets.map((a) => ({ goalId: a.goalId, assetId: a.id, value: convertToUsd(a.amount, a.currency, state.fx?.rates) })),
  ];
}

/** Теги позиції: власні теги активу плюс теги його цілі. */
function tagsOf(item: TagItem, goals: Goal[], assets: GenericAsset[]): string[] {
  const goalTags = goals.find((g) => g.id === item.goalId)?.tags ?? [];
  const assetTags = item.assetId ? (assets.find((a) => a.id === item.assetId)?.tags ?? []) : [];
  return [...goalTags, ...assetTags];
}

// Сума позицій із хоча б одним із тегів (без тегів — усі). null — серед потрібних позицій немає курсу.
function sumItems(items: TagItem[], goals: Goal[], assets: GenericAsset[], tags: string[]): number | null {
  let total = 0;
  for (const item of items) {
    if (tags.length && !tagsOf(item, goals, assets).some((t) => tags.includes(t))) continue;
    if (item.value === null) return null;
    total += item.value;
  }
  return total;
}

function pointFor(date: string, live: boolean, items: TagItem[], goals: Goal[], assets: GenericAsset[], tags: string[]): TagPoint | null {
  const total = sumItems(items, goals, assets, tags);
  if (total === null) return null;
  const point = { date, live, [TOTAL_KEY]: total } as unknown as TagPoint;
  for (const t of tags) {
    const v = sumItems(items, goals, assets, [t]);
    if (v === null) return null;
    point[tagKey(t)] = v;
  }
  return point;
}

/**
 * Історія суми коштів по вибраних хештегах: «разом» (кожна позиція один раз, без подвійного рахунку)
 * і окрема лінія на кожен тег. Теги беруться з активу та його цілі; `current` — остання точка «зараз».
 */
export function buildTagHistory(
  snapshots: Snapshot[],
  goals: Goal[],
  assets: GenericAsset[],
  current: TagItem[],
  tags: string[],
  period: CapitalPeriod,
  today: string,
): TagPoint[] {
  const points = latestPerDay(snapshots)
    .map((s) => {
      const items = snapshotItems(s);
      return items ? pointFor(s.date, false, items, goals, assets, tags) : null;
    })
    .filter((p): p is TagPoint => p !== null);
  return finish(points, pointFor(today, true, current, goals, assets, tags), period, today);
}
