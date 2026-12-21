/**
 * Qué se refresca cuando cambia un Quote (spec 0006). No es un archivo "use server": sus
 * funciones no se exponen como acciones.
 */
import "server-only";

import { updateTag } from "next/cache";

import { CATALOG_TAG, profileTag, quoteTag } from "@/lib/data/cache-tags";
import type { QuoteChange } from "@/lib/data/quote-writes";

/**
 * Su página y el perfil de su dueño; si el autor lo destacaba, también el feed y las
 * anclas del lector, que salen del catálogo.
 */
export function refreshQuote(change: QuoteChange): void {
  if (change.kind === "missing") return;
  updateTag(quoteTag(change.quoteId));
  updateTag(profileTag(change.ownerId));
  if (change.inFeed) updateTag(CATALOG_TAG);
}
