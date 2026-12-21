/**
 * Arma lo que las listas de Quotes necesitan de quien mira (specs 0003 y 0006). La sesión
 * no se espera aquí: lo que está en caché se muestra al momento y solo los Me gusta y los
 * menús esperan.
 */
import "server-only";

import {
  getFeedLikesViewerState,
  getQuoteLikesViewerState,
} from "@/lib/data/viewer-state";
import type { ReaderQuote } from "@/lib/domain/types";
import {
  removeQuote,
  reportQuote,
  toggleQuoteLike,
} from "@/features/quotes/quote-actions";
import type { QuoteLikesValue } from "@/features/quotes/quote-like-button";
import type { ReaderQuotesValue } from "@/features/quotes/reader-quote-card";

export function quoteLikesFor(): QuoteLikesValue {
  return { viewerState: getFeedLikesViewerState(), toggleQuoteLike };
}

/** Para una lista de Quotes de lectores: quién mira, sus Me gusta en ellos y las acciones. */
export function readerQuotesFor(
  quotes: readonly ReaderQuote[],
): ReaderQuotesValue {
  return {
    viewerState: getQuoteLikesViewerState(quotes.map((quote) => quote.id)),
    toggleQuoteLike,
    removeQuote,
    reportQuote,
  };
}
