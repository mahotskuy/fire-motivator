import { t } from "../i18n";
import { LanguageSwitch } from "./LanguageSwitch";

export function SignInScreen({ onSignIn, error }: { onSignIn: () => void; error: string | null }) {
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-xl max-w-sm w-full text-center space-y-4">
        <div className="flex justify-end -mt-4 -mr-4">
          <LanguageSwitch />
        </div>
        <div className="text-3xl">🚀</div>
        <h1 className="text-xl font-extrabold text-white">{t("FIRE & IBKR Капітал")}</h1>
        <p className="text-sm text-slate-300">
          {t("Рахує, скільки капіталу потрібно для пасивного доходу, і показує, коли ти до нього дійдеш.")}
        </p>
        <p className="text-xs text-slate-400">
          {t("Увійди через Google. Твої дані приватні: їх бачиш лише ти, на всіх своїх пристроях.")}
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="w-full bg-white hover:bg-slate-200 text-slate-900 font-bold rounded-xl px-4 py-2.5 text-sm transition"
        >
          {t("Увійти через Google")}
        </button>
        {error && <p className="text-xs text-rose-400">{error}</p>}
      </div>
    </div>
  );
}
