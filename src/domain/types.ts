export interface Settings {
  targetMonthlyPassive: number;
  mandatoryMonthlySave: number;
  expectedGrowthRate: number;
  expectedDividendYield: number;
  currentAge: number;
  planStartDate: string;
}

import type { Currency, FxCache, FxRates } from "./currency";

export interface Asset {
  ticker: string;
  shares: number;
  avgBuyPrice: number;
  marketPrice: number;
  goalId: string;
}

export interface GenericAsset {
  id: string;
  name: string;
  currency: Currency;
  amount: number;
  goalId: string;
  // Free-form hashtags (stored without '#', lowercase)
  tags?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface SnapshotStock {
  ticker: string;
  shares: number;
  value: number;
  goalId: string;
  goalName: string;
}

export interface SnapshotGenericAsset {
  id: string;
  name: string;
  currency: Currency;
  amount: number;
  usdValue: number;
  goalId: string;
  goalName: string;
}

// Fields below `totalCostBasis` exist only on complete snapshots; legacy ones hold stock data only.
export interface Snapshot {
  id: string;
  date: string;
  timestamp: string;
  totalMarketValue: number;
  totalCostBasis: number;
  positionsSummary: string;
  note: string;
  stocksValue?: number;
  genericValue?: number;
  combinedWealth?: number;
  fireValue?: number;
  stocks?: SnapshotStock[];
  genericAssets?: SnapshotGenericAsset[];
  fxRates?: FxRates;
  usedCachedRates?: boolean;
}

export interface Goal {
  id: string;
  name: string;
  targetAmount: number;
  targetDate: string;
  builtIn?: boolean;
  // Free-form hashtags (stored without '#', lowercase) for extra info about the goal.
  tags?: string[];
}

export interface Transaction {
  date: string;
  goalName: string;
  goalId?: string;
  amount: number;
  note: string;
}

export type LedgerKind = "initial" | "deposit" | "adjustment" | "transfer";

// Один рядок журналу руху коштів по «іншому активу». amount зі знаком: + зарахування, − списання.
// Журнал не змінює залишок сам: залишок активу окреме число, а журнал має з ним збігатися.
export interface LedgerEntry {
  id: string;
  createdAt: string;
  updatedAt: string;
  kind: LedgerKind;
  assetId: string;
  assetName: string;
  currency: Currency;
  amount: number;
  // Обидві «ноги» одного переказу мають однаковий transferId
  transferId?: string;
  counterAssetId?: string;
  counterAssetName?: string;
  // Одиниць валюти зарахування за одиницю валюти списання
  fxRate?: number;
}

export type DepositItem =
  | { kind: "stock"; ticker: string; shares: number; price: number; usd: number; fire: boolean }
  | { kind: "generic"; assetId: string; name: string; currency: Currency; amount: number; usd: number; fire: boolean };

// Один збережений внесок: з нього малюються і підсумок після збереження, і картка «Останній внесок»
export interface Deposit {
  id: string;
  date: string;
  timestamp: string;
  items: DepositItem[];
  totalUsd: number;
  fireUsd: number;
  daysCloser: number;
  projectedUsd: number;
  monthlyDividends: number;
  freedomDays: number;
  levelBefore: number;
  levelAfter: number;
}

export interface AppState {
  settings: Settings;
  assets: Asset[];
  genericAssets: GenericAsset[];
  ledger: LedgerEntry[];
  snapshots: Snapshot[];
  goals: Goal[];
  transactions: Transaction[];
  fx: FxCache | null;
  // Порядок рівнів покриття рахунків: id з BILL_LEVELS, перший заповнюється першим
  billLevelOrder: number[];
  deposits: Deposit[];
  // Скільки вже вкладено в рік до першого внеску в застосунку: ключ — рік ("2026")
  priorInvested: Record<string, number>;
}
