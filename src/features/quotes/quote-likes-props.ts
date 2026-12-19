/**
 * Arma lo que el Me gusta del feed necesita (spec 0003, paso 2, bloque 4). La sesión no
 * se espera aquí: el feed en caché se muestra al momento y solo el corazón espera.
 */
import "server-only";

import { getQuoteLikesViewerState } from "@/lib/data/viewer-state";
import { toggleQuoteLike } from "@/features/quotes/quote-actions";
import type { QuoteLikesValue } from "@/features/quotes/quote-like-button";

export function quoteLikesFor(): QuoteLikesValue {
  return { viewerState: getQuoteLikesViewerState(), toggleQuoteLike };
}
