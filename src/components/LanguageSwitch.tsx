import { setLang, t, useLang, type Lang } from "../i18n";

const LANGS: { id: Lang; label: string }[] = [
  { id: "uk", label: "UA" },
  { id: "en", label: "EN" },
];

/** UA / EN toggle. The choice is remembered in this browser. */
export function LanguageSwitch({ className = "" }: { className?: string }) {
  const lang = useLang();
  return (
    <div role="group" aria-label={t("Мова")} className={`inline-flex bg-slate-950 border border-slate-700 rounded-xl p-0.5 ${className}`}>
      {LANGS.map((l) => (
        <button
          key={l.id}
          type="button"
          aria-pressed={lang === l.id}
          onClick={() => setLang(l.id)}
          className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${lang === l.id ? "bg-slate-700 text-white" : "text-slate-400 hover:text-slate-200"}`}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}
