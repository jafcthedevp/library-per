/** Donde las flechas ya significan otra cosa: escribir, elegir, pestañas, el panel. */
const OWN_ARROWS =
  "input, textarea, select, [contenteditable]:not([contenteditable='false']), [role='tablist'], [data-comments-panel]";

/**
 * ¿Las flechas son de otro? Con el foco en un campo o en el panel de comentarios,
 * y con un menú de la cabecera o del Quote abierto, no cambian de Quote.
 */
export function ownsArrowKeys(target: EventTarget | null): boolean {
  if (target instanceof Element && target.closest(OWN_ARROWS)) return true;
  return (
    document.querySelector(
      "header [aria-expanded='true'], [data-feed] [aria-expanded='true']",
    ) !== null
  );
}
