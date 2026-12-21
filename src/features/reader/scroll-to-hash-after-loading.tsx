"use client";

import { useEffect } from "react";

/**
 * Va dentro de un estado de carga. Next busca el destino de `#…` al cambiar de página y,
 * si aún no está, ya no salta; aquí se salta cuando el contenido reemplaza a la carga
 * (un Quote del feed abre el capítulo en su frase).
 */
export function ScrollToHashAfterLoading() {
  useEffect(
    () => () => {
      const id = window.location.hash.slice(1);
      if (id !== "") document.getElementById(id)?.scrollIntoView();
    },
    [],
  );
  return null;
}
