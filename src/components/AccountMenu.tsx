import { useEffect, useState, type ChangeEvent } from "react";
import type { SaveStatus } from "../hooks/useFireState";

interface Props {
  email?: string;
  status: SaveStatus;
  onExport: () => void;
  onImport: (file: File) => void;
  onSignOut?: () => void;
}

function syncInfo(status: SaveStatus): { dot: string; text: string } {
  if (status.kind === "saving") return { dot: "bg-amber-400 animate-pulse", text: "Збереження…" };
  if (status.kind === "error") return { dot: "bg-rose-400", text: "Помилка збереження" };
  if (status.kind === "saved") return { dot: "bg-emerald-400", text: `Остання синхронізація • ${status.at.toLocaleTimeString("uk-UA")}` };
  return { dot: "bg-emerald-400", text: "Дані завантажено" };
}

// Аватар у куті з крапкою стану. Дотик відкриває нижню картку: пошта, остання синхронізація і вихід.
// Технічних подробиць (UID, назва сховища, час оновлення цін) тут немає навмисно.
export function AccountMenu({ email, status, onExport, onImport, onSignOut }: Props) {
  const [open, setOpen] = useState(false);
  const [backup, setBackup] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const close = () => {
    setOpen(false);
    setBackup(false);
  };
  const sync = syncInfo(status);
  const initial = (email?.trim()[0] ?? "💾").toUpperCase();
  const avatar = "rounded-full bg-gradient-to-br from-indigo-500 to-emerald-500 text-white font-bold flex items-center justify-center";
  const btn =
    "flex-1 justify-center inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold px-3.5 py-2.5 rounded-xl transition cursor-pointer";

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onImport(file);
    e.target.value = "";
    close();
  };

  return (
    <div className="flex justify-end">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label="Акаунт"
        className={`relative w-9 h-9 text-sm ${avatar} focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-400`}
      >
        {initial}
        <span className={`absolute -right-0.5 -bottom-0.5 w-3 h-3 rounded-full border-2 border-slate-950 ${sync.dot}`} />
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-2" role="dialog" aria-modal="true" aria-label="Акаунт">
          <button type="button" aria-label="Закрити" onClick={close} className="absolute inset-0 bg-slate-950/70" />
          <div className="relative w-full max-w-md bg-slate-900 border border-slate-700 rounded-3xl p-4 pb-5 space-y-3 shadow-2xl">
            <div className="w-9 h-1 rounded-full bg-slate-700 mx-auto" />
            <div className="flex items-center gap-3">
              <span className={`w-10 h-10 shrink-0 ${avatar}`}>{initial}</span>
              <div className="min-w-0">
                {email && <div className="text-sm font-semibold text-white break-all">{email}</div>}
                <div className="text-xs text-slate-400 flex items-center gap-1.5">
                  <span className={`w-1.5 h-1.5 rounded-full ${sync.dot}`} />
                  {sync.text}
                </div>
              </div>
            </div>
            <div className="bg-slate-950/60 border border-slate-800 rounded-2xl overflow-hidden">
              <button
                type="button"
                onClick={() => setBackup((b) => !b)}
                aria-expanded={backup}
                className="w-full flex items-center gap-3 px-3 py-3 text-sm text-slate-200 hover:bg-slate-800/60 text-left"
              >
                <span className="w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center">💾</span>
                Резервна копія
                <span className="ml-auto text-slate-500">{backup ? "⌃" : "›"}</span>
              </button>
              {backup && (
                <div className="flex gap-2 p-3 pt-0">
                  <button type="button" className={btn} onClick={() => { onExport(); close(); }}>
                    📥 Експорт JSON
                  </button>
                  <label className={btn}>
                    📤 Імпорт JSON
                    <input type="file" accept=".json" onChange={onFile} className="hidden" />
                  </label>
                </div>
              )}
            </div>
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="w-full bg-slate-800 hover:bg-slate-700 text-rose-300 border border-rose-950 text-sm font-bold py-2.5 rounded-xl transition"
              >
                Вийти
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
