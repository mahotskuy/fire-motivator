import { useSyncExternalStore } from "react";
import { en } from "./en";

export type Lang = "uk" | "en";

const STORAGE_KEY = "fire_lang";
const listeners = new Set<() => void>();

function detectLang(): Lang {
  // Тести перевіряють українські рядки, тож там мова завжди українська
  if (import.meta.env.MODE === "test") return "uk";
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "uk" || saved === "en") return saved;
  } catch {
    // Сховище може бути недоступне (приватний режим): визначаємо за мовою браузера
  }
  const nav = typeof navigator !== "undefined" ? navigator.language : "";
  return /^(uk|ru|be)\b/i.test(nav) ? "uk" : "en";
}

let current: Lang = detectLang();
if (typeof document !== "undefined") document.documentElement.lang = current;

export function getLang(): Lang {
  return current;
}

export function setLang(lang: Lang): void {
  if (lang === current) return;
  current = lang;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Мова просто не запам'ятається між візитами
  }
  if (typeof document !== "undefined") document.documentElement.lang = lang;
  listeners.forEach((l) => l());
}

/** Locale for number/date formatting of the current language. */
export function locale(): string {
  return current === "uk" ? "uk-UA" : "en-US";
}

type Vars = Record<string, string | number>;

const fill = (text: string, vars?: Vars) =>
  vars ? text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : text;

/**
 * Translates a Ukrainian source string. The Ukrainian text is the key; `en.ts` holds the English version.
 * Placeholders look like `{name}` and are filled from `vars`.
 */
export function t(uk: string, vars?: Vars): string {
  return fill(current === "en" ? (en[uk] ?? uk) : uk, vars);
}

/** Ukrainian plural form: one (1, 21), few (2-4, 22-24), many (5-20, 25...). */
export function pluralUk(n: number, one: string, few: string, many: string): string {
  const d = n % 10;
  const h = n % 100;
  return d === 1 && h !== 11 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Re-renders the calling component when the language changes. */
export function useLang(): Lang {
  return useSyncExternalStore(subscribe, getLang, getLang);
}

/** Marks a Ukrainian string as translatable without translating it yet (for module-level constants); pass it through `t` when rendering. */
export const tk = (uk: string): string => uk;

/** Picks the plural word for `n` in the current language: Ukrainian one/few/many, English one/other. */
export function plural(n: number, uk: [string, string, string], en: [string, string]): string {
  return current === "en" ? (n === 1 ? en[0] : en[1]) : pluralUk(n, uk[0], uk[1], uk[2]);
}
