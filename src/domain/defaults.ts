import { getLang } from "../i18n";
import { FOREIGN_CURRENCIES, isCurrency, type FxCache, type FxRates } from "./currency";
import { FIRE_GOAL_ID, createFireGoal } from "./goals";
import type { Asset, AppState, Deposit, DepositItem, GenericAsset, Goal, Transaction } from "./types";

export interface BillLevel {
  id: number;
  name: string;
  icon: string;
  baseCost: number;
}

// Приклад портфеля для першого запуску; реальні дані вводяться в браузері
const SAMPLE_ASSETS: Asset[] = [
  { ticker: "VOO", shares: 10, avgBuyPrice: 600.0, marketPrice: 704.5, goalId: FIRE_GOAL_ID },
  { ticker: "VXUS", shares: 40, avgBuyPrice: 65.0, marketPrice: 74.8, goalId: FIRE_GOAL_ID },
  { ticker: "SCHD", shares: 30, avgBuyPrice: 80.0, marketPrice: 89.2, goalId: FIRE_GOAL_ID },
];

const SAMPLE_CUSHION_ID = "goal-cushion";

// Базова сума = $1,000/міс, масштабується пропорційно до цільового доходу
export const BILL_LEVELS: BillLevel[] = [
  { id: 1, name: "Мобільний, Інтернет та підписки", icon: "🌐", baseCost: 20 },
  { id: 2, name: "Комунальні платежі", icon: "⚡", baseCost: 80 },
  { id: 3, name: "Спортзал та догляд", icon: "🏋️", baseCost: 150 },
  { id: 4, name: "Базовий продуктовий кошик", icon: "🛒", baseCost: 350 },
  { id: 5, name: "Доставки, заклади та дозвілля", icon: "🍕", baseCost: 200 },
  { id: 6, name: "Подорожі, оновлення речей та резерв", icon: "✈️", baseCost: 200 },
];

const BILL_NAMES_EN: Record<number, string> = {
  1: "Phone, internet and subscriptions",
  2: "Utilities",
  3: "Gym and personal care",
  4: "Basic groceries",
  5: "Delivery, eating out and leisure",
  6: "Travel, replacing things and a reserve",
};

// Назва рахунку мовою інтерфейсу
export function billName(id: number, fallback = ""): string {
  const uk = BILL_LEVELS.find((b) => b.id === id)?.name ?? fallback;
  return getLang() === "en" ? (BILL_NAMES_EN[id] ?? uk) : uk;
}

export const DEFAULT_BILL_LEVEL_ORDER: number[] = BILL_LEVELS.map((bill) => bill.id);

// Лишає лише відомі рівні без повторів; відсутні (нові або пошкоджені збереження) дописуються в кінець стандартного порядку
export function normalizeBillLevelOrder(raw: unknown): number[] {
  const known = new Set(DEFAULT_BILL_LEVEL_ORDER);
  const order: number[] = [];
  if (Array.isArray(raw)) {
    for (const item of raw) {
      const id = Number(item);
      if (known.has(id) && !order.includes(id)) order.push(id);
    }
  }
  for (const id of DEFAULT_BILL_LEVEL_ORDER) if (!order.includes(id)) order.push(id);
  return order;
}

export function createDefaultState(): AppState {
  return {
    settings: {
      targetMonthlyPassive: 1000,
      mandatoryMonthlySave: 500,
      expectedGrowthRate: 6,
      expectedDividendYield: 4,
      currentAge: 31,
      planStartDate: "2024-01-01",
    },
    assets: SAMPLE_ASSETS.map((a) => ({ ...a })),
    genericAssets: [],
    fx: null,
    snapshots: [
      {
        id: "snap-sample",
        date: "2026-09-30",
        timestamp: "2026-09-30T18:00:00.000Z",
        totalMarketValue: 11000.0,
        totalCostBasis: 10200.0,
        positionsSummary: "VOO (10), VXUS (40), SCHD (30)",
        note: "Приклад снепшоту",
      },
    ],
    goals: [
      createFireGoal(),
      { id: SAMPLE_CUSHION_ID, name: "🛡️ Фінансова подушка", targetAmount: 3000, targetDate: "2027-06-30" },
      { id: "goal-vacation", name: "🏔️ Відпустка", targetAmount: 1000, targetDate: "2027-08-01" },
    ],
    transactions: [
      { date: "2026-09-05", goalName: "🛡️ Фінансова подушка", goalId: SAMPLE_CUSHION_ID, amount: 500, note: "Приклад" },
    ],
    billLevelOrder: [...DEFAULT_BILL_LEVEL_ORDER],
    deposits: [],
    priorInvested: {},
    onboarded: true,
  };
}

// Порожній старт для нового користувача хмарної версії: без прикладів, з кроком першого налаштування
export function createEmptyState(): AppState {
  const sample = createDefaultState();
  return {
    ...sample,
    settings: { ...sample.settings, planStartDate: new Date().toISOString().split("T")[0] },
    assets: [],
    snapshots: [],
    goals: [createFireGoal()],
    transactions: [],
    onboarded: false,
  };
}

// Детермінований id для цілей зі старих збережень, щоб повторне завантаження не змінювало зв'язки
function legacyGoalId(name: string): string {
  let hash = 5381;
  for (let i = 0; i < name.length; i++) hash = ((hash * 33) ^ name.charCodeAt(i)) >>> 0;
  return `goal-${hash.toString(36)}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object";
}

function normalizeGoals(raw: unknown, fallback: Goal[]): Goal[] {
  const source = Array.isArray(raw) ? raw : fallback;
  const goals: Goal[] = [createFireGoal()];
  for (const item of source) {
    if (!isRecord(item) || typeof item.name !== "string" || !item.name) continue;
    if (item.builtIn === true || item.id === FIRE_GOAL_ID) continue;
    const id = typeof item.id === "string" && item.id ? item.id : legacyGoalId(item.name);
    if (goals.some((g) => g.id === id)) continue;
    goals.push({
      id,
      name: item.name,
      targetAmount: Number(item.targetAmount) || 0,
      targetDate: typeof item.targetDate === "string" ? item.targetDate : "",
    });
  }
  return goals;
}

function normalizeStocks(raw: unknown, goals: Goal[], fallback: Asset[]): Asset[] {
  const source = Array.isArray(raw) ? raw : fallback;
  const assets: Asset[] = [];
  for (const item of source) {
    if (!isRecord(item) || typeof item.ticker !== "string" || !item.ticker) continue;
    const goalId = typeof item.goalId === "string" && goals.some((g) => g.id === item.goalId) ? item.goalId : FIRE_GOAL_ID;
    assets.push({
      ticker: item.ticker,
      shares: Number(item.shares) || 0,
      avgBuyPrice: Number(item.avgBuyPrice) || 0,
      marketPrice: Number(item.marketPrice) || 0,
      goalId,
    });
  }
  return assets;
}

function normalizeGenericAssets(raw: unknown, goals: Goal[]): GenericAsset[] {
  if (!Array.isArray(raw)) return [];
  const list: GenericAsset[] = [];
  for (const item of raw) {
    if (!isRecord(item) || typeof item.id !== "string" || !item.id) continue;
    if (typeof item.name !== "string" || !item.name || !isCurrency(item.currency)) continue;
    const amount = Number(item.amount);
    if (!Number.isFinite(amount) || amount < 0) continue;
    const created = typeof item.createdAt === "string" && item.createdAt ? item.createdAt : new Date().toISOString();
    list.push({
      id: item.id,
      name: item.name,
      currency: item.currency,
      amount,
      goalId: typeof item.goalId === "string" && goals.some((g) => g.id === item.goalId) ? item.goalId : FIRE_GOAL_ID,
      createdAt: created,
      updatedAt: typeof item.updatedAt === "string" && item.updatedAt ? item.updatedAt : created,
    });
  }
  return list;
}

function normalizeTransactions(raw: unknown, goals: Goal[], fallback: Transaction[]): Transaction[] {
  const source = Array.isArray(raw) ? raw : fallback;
  const list: Transaction[] = [];
  for (const item of source) {
    if (!isRecord(item)) continue;
    const goalName = typeof item.goalName === "string" ? item.goalName : "";
    // Осиротілій історії завжди дається стійкий id-маркер: так видалена ціль не воскресає після перестворення і Firestore не отримує undefined
    const goalId =
      typeof item.goalId === "string" && item.goalId
        ? item.goalId
        : (goals.find((g) => !g.builtIn && g.name === goalName)?.id ?? `deleted-${legacyGoalId(goalName)}`);
    list.push({
      date: typeof item.date === "string" ? item.date : "",
      goalName,
      goalId,
      amount: Number(item.amount) || 0,
      note: typeof item.note === "string" ? item.note : "",
    });
  }
  return list;
}

const num = (v: unknown): number => (Number.isFinite(Number(v)) ? Number(v) : 0);

function normalizeDepositItem(raw: unknown): DepositItem | null {
  if (!isRecord(raw)) return null;
  if (raw.kind === "stock" && typeof raw.ticker === "string" && raw.ticker) {
    return { kind: "stock", ticker: raw.ticker, shares: num(raw.shares), price: num(raw.price), usd: num(raw.usd), fire: raw.fire !== false };
  }
  if (raw.kind === "generic" && typeof raw.assetId === "string" && typeof raw.name === "string" && isCurrency(raw.currency)) {
    return { kind: "generic", assetId: raw.assetId, name: raw.name, currency: raw.currency, amount: num(raw.amount), usd: num(raw.usd), fire: raw.fire !== false };
  }
  return null;
}

function normalizeDeposits(raw: unknown): Deposit[] {
  if (!Array.isArray(raw)) return [];
  const list: Deposit[] = [];
  for (const item of raw) {
    if (!isRecord(item) || typeof item.id !== "string" || typeof item.date !== "string") continue;
    const items = (Array.isArray(item.items) ? item.items : []).flatMap((i) => normalizeDepositItem(i) ?? []);
    list.push({
      id: item.id,
      date: item.date,
      timestamp: typeof item.timestamp === "string" ? item.timestamp : "",
      items,
      totalUsd: num(item.totalUsd),
      fireUsd: num(item.fireUsd),
      daysCloser: num(item.daysCloser),
      projectedUsd: num(item.projectedUsd),
      monthlyDividends: num(item.monthlyDividends),
      freedomDays: num(item.freedomDays),
      levelBefore: num(item.levelBefore),
      levelAfter: num(item.levelAfter),
    });
  }
  return list;
}

function normalizePriorInvested(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isRecord(raw)) return out;
  for (const [year, value] of Object.entries(raw)) {
    const n = Number(value);
    if (/^\d{4}$/.test(year) && Number.isFinite(n) && n > 0) out[year] = n;
  }
  return out;
}

function normalizeFx(raw: unknown): FxCache | null {
  if (!isRecord(raw) || !isRecord(raw.rates)) return null;
  const rates: FxRates = {};
  for (const currency of FOREIGN_CURRENCIES) {
    const entry = raw.rates[currency];
    if (!isRecord(entry)) continue;
    const rate = Number(entry.rate);
    if (rate > 0 && Number.isFinite(rate) && typeof entry.date === "string") rates[currency] = { rate, date: entry.date };
  }
  return Object.keys(rates).length ? { rates, fetchedAt: typeof raw.fetchedAt === "string" ? raw.fetchedAt : "" } : null;
}

export function normalizeState(parsed: unknown): AppState {
  const defaults = createDefaultState();
  if (!isRecord(parsed)) return defaults;
  const p = parsed;
  const s = (p.settings ?? {}) as Record<string, unknown>;
  const goals = normalizeGoals(p.goals, defaults.goals);

  return {
    settings: {
      targetMonthlyPassive: Number(s.targetMonthlyPassive) || 1000,
      mandatoryMonthlySave: Number(s.mandatoryMonthlySave) || 500,
      expectedGrowthRate: Number(s.expectedGrowthRate ?? 6),
      expectedDividendYield: Number(s.expectedDividendYield ?? 4),
      currentAge: Number(s.currentAge) || 31,
      planStartDate: typeof s.planStartDate === "string" && s.planStartDate ? s.planStartDate : "2024-01-01",
    },
    assets: normalizeStocks(p.assets, goals, defaults.assets),
    genericAssets: normalizeGenericAssets(p.genericAssets, goals),
    snapshots: Array.isArray(p.snapshots) ? (p.snapshots as AppState["snapshots"]) : defaults.snapshots,
    goals,
    transactions: normalizeTransactions(p.transactions, goals, defaults.transactions),
    fx: normalizeFx(p.fx),
    billLevelOrder: normalizeBillLevelOrder(p.billLevelOrder),
    deposits: normalizeDeposits(p.deposits),
    priorInvested: normalizePriorInvested(p.priorInvested),
    // Старі збереження не мають прапорця: їхні власники вже користуються застосунком
    onboarded: p.onboarded !== false,
  };
}

