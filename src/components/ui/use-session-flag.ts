"use client";

import { useSyncExternalStore } from "react";

/** Aviso a los componentes de esta pestaña: `storage` solo llega a las demás. */
const CHANGE_EVENT = "session-flag-change";

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/**
 * Una marca que dura lo que la pestaña abierta (`sessionStorage`), como "ya cerré este
 * aviso". En el servidor no hay pestaña: vale `serverValue`.
 */
export function useSessionFlag(
  key: string,
  serverValue: boolean,
): [boolean, () => void] {
  const isSet = useSyncExternalStore(
    subscribe,
    () => window.sessionStorage.getItem(key) === "1",
    () => serverValue,
  );
  function set() {
    window.sessionStorage.setItem(key, "1");
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }
  return [isSet, set];
}
