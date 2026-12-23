/**
 * Una preferencia que se guarda en este navegador (`localStorage`) y avisa cuando cambia,
 * aquí o en otra pestaña. Quien la usa valida lo leído.
 */
export interface StoredPreference {
  read: () => string | null;
  /** `null` la olvida. */
  save: (value: string | null) => void;
  subscribe: (listener: () => void) => () => void;
}

export function storedPreference(key: string): StoredPreference {
  const listeners = new Set<() => void>();
  /** Solo cuenta si el navegador bloquea `localStorage`: dura lo que la página. */
  let unsaved: string | null = null;

  return {
    read() {
      try {
        return localStorage.getItem(key) ?? unsaved;
      } catch {
        // Almacenamiento bloqueado por el navegador: vale lo elegido en esta página.
        return unsaved;
      }
    },
    save(value) {
      unsaved = value;
      try {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
      } catch {
        // Almacenamiento bloqueado o lleno: el cambio se ve igual, pero no se recuerda.
      }
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      window.addEventListener("storage", listener);
      return () => {
        listeners.delete(listener);
        window.removeEventListener("storage", listener);
      };
    },
  };
}
