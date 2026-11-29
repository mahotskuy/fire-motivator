import { useState, type FormEvent } from "react";
import { sanitizeSettings } from "../domain/calc";
import type { Settings } from "../domain/types";
import { t, tk } from "../i18n";
import { LanguageSwitch } from "./LanguageSwitch";

interface Props {
  settings: Settings;
  email?: string;
  onDone: (settings: Settings) => void;
  onSignOut?: () => void;
}

type NumericKey = "targetMonthlyPassive" | "mandatoryMonthlySave" | "currentAge";

const FIELDS: { key: NumericKey; label: string; hint: string; step: number; min: number; max?: number }[] = [
  { key: "targetMonthlyPassive", label: tk("Бажаний пасивний дохід ($/міс)"), hint: tk("Скільки на місяць мають приносити інвестиції"), step: 50, min: 100 },
  { key: "mandatoryMonthlySave", label: tk("Скільки інвестуєш щомісяця ($)"), hint: tk("Регулярний внесок у FIRE-портфель"), step: 50, min: 50 },
  { key: "currentAge", label: tk("Твій вік"), hint: tk("Для прогнозу віку виходу на пенсію"), step: 1, min: 16, max: 90 },
];

const inputClass =
  "w-full bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-lg px-3 py-2 text-base font-bold text-white focus:outline-none";

// Перший вхід нового користувача: базові параметри плану, решту можна змінити пізніше в налаштуваннях
export function OnboardingScreen({ settings, email, onDone, onSignOut }: Props) {
  const [values, setValues] = useState<Record<NumericKey, string>>({
    targetMonthlyPassive: String(settings.targetMonthlyPassive),
    mandatoryMonthlySave: String(settings.mandatoryMonthlySave),
    currentAge: String(settings.currentAge),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: Settings = { ...settings };
    for (const f of FIELDS) {
      const num = Number(values[f.key]);
      if (values[f.key] !== "" && Number.isFinite(num)) next[f.key] = num;
    }
    onDone(sanitizeSettings(next));
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <form
        onSubmit={submit}
        className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xl max-w-md w-full space-y-5"
      >
        <div className="flex justify-end -mt-2 -mr-2">
          <LanguageSwitch />
        </div>
        <div className="text-center space-y-2">
          <div className="text-3xl">🚀</div>
          <h1 className="text-xl font-extrabold text-white">{t("Вітаю у FIRE Motivator!")}</h1>
          <p className="text-xs text-slate-400">
            {t("Задай свою ціль — і застосунок порахує, скільки капіталу потрібно і коли ти її досягнеш. Усе це можна змінити пізніше.")}
          </p>
        </div>

        {FIELDS.map((f) => (
          <div key={f.key}>
            <label htmlFor={`onb-${f.key}`} className="block text-xs font-semibold text-slate-300 mb-1">
              {t(f.label)}
            </label>
            <input
              id={`onb-${f.key}`}
              type="number"
              inputMode="decimal"
              step={f.step}
              min={f.min}
              max={f.max}
              value={values[f.key]}
              onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
              className={inputClass}
            />
            <p className="text-[11px] text-slate-500 mt-1">{t(f.hint)}</p>
          </div>
        ))}

        <button
          type="submit"
          className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl px-4 py-2.5 text-sm transition"
        >
          {t("Почати")}
        </button>

        {(email || onSignOut) && (
          <div className="flex justify-center gap-3 text-[11px] text-slate-500">
            {email && <span>{email}</span>}
            {onSignOut && (
              <button type="button" onClick={onSignOut} className="underline hover:text-slate-300">
                {t("Вийти")}
              </button>
            )}
          </div>
        )}
      </form>
    </div>
  );
}
