import { doc, getDoc, setDoc, type Firestore } from "firebase/firestore";
import { normalizeState } from "../domain/defaults";
import type { AppState } from "../domain/types";
import type { StateStorage } from "./StateStorage";

// Один документ на користувача: users/{uid}. Доступ обмежується правилами Firestore.
export function createFirestoreStorage(db: Firestore, uid: string): StateStorage {
  const ref = doc(db, "users", uid);

  return {
    label: "Firebase Cloud",

    async load(): Promise<AppState | null> {
      const snap = await getDoc(ref);
      // Нового користувача немає в базі: застосунок почне з порожнього стану.
      // Локальні дані браузера не переносимо, бо на спільному пристрої вони можуть бути чужими.
      return snap.exists() ? normalizeState(snap.data()) : null;
    },

    async save(state: AppState): Promise<void> {
      await setDoc(ref, { ...state, updatedAt: new Date().toISOString() });
    },
  };
}
