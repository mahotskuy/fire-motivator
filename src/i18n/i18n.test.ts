import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { en } from "./en";
import { getLang, plural, setLang, t } from "./index";

const SRC = join(__dirname, "..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && !name.includes(".test.") ? [path] : [];
  });
}

// Every literal passed to t("...") or tk("...") in the app
function usedKeys(): string[] {
  const keys = new Set<string>();
  const re = /\bt[k]?\(\s*"((?:[^"\\]|\\.)*)"/g;
  for (const file of sourceFiles(SRC)) {
    for (const m of readFileSync(file, "utf8").matchAll(re)) keys.add(JSON.parse(`"${m[1]}"`));
  }
  return [...keys];
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("i18n", () => {
  const keys = usedKeys();

  it("usedKeys_FindsTheAppStrings", () => {
    expect(keys.length).toBeGreaterThan(200);
  });

  it("everyUsedString_HasAnEnglishTranslation", () => {
    expect(keys.filter((k) => !(k in en))).toEqual([]);
  });

  it("everyTranslation_KeepsThePlaceholdersOfItsSource", () => {
    const broken = Object.entries(en).filter(([uk, eng]) => placeholders(uk).join() !== placeholders(eng).join());
    expect(broken).toEqual([]);
  });

  it("englishStrings_HaveNoCyrillicLeft", () => {
    expect(Object.values(en).filter((v) => /[Ѐ-ӿ]/.test(v))).toEqual([]);
  });

  it("t_SwitchesLanguageAndFillsPlaceholders", () => {
    expect(getLang()).toBe("uk");
    expect(t("Ціль {year}", { year: 2027 })).toBe("Ціль 2027");
    setLang("en");
    try {
      expect(t("Ціль {year}", { year: 2027 })).toBe("2027 goal");
      expect(plural(1, ["день", "дні", "днів"], ["day", "days"])).toBe("day");
      expect(plural(5, ["день", "дні", "днів"], ["day", "days"])).toBe("days");
    } finally {
      setLang("uk");
    }
    expect(plural(3, ["день", "дні", "днів"], ["day", "days"])).toBe("дні");
  });
});
