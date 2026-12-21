/** Quotes de lectores en un perfil y en Siguiendo (spec 0006). Sin React. */
import type { QuotePageContext } from "@/lib/data/catalog";
import type { ReaderQuote, ReaderQuotePage, Viewer } from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import { FRAGMENT_MISSING_NOTICE } from "@/features/quotes/quote-feed-model";

export const QUOTE_LIST_FAILED = "No pudimos cargar más. Inténtalo de nuevo.";
export const DELETE_QUOTE_QUESTION =
  "¿Borrar este Quote? También se borran sus comentarios.";
export const DELETE_FEATURED_QUOTE_QUESTION =
  "¿Borrar este Quote? También sale del feed de Quotes y se borran sus comentarios.";
export const REPORT_QUOTE_QUESTION =
  "¿Reportar este Quote? Se ocultará si varias personas lo reportan.";
export const HIDDEN_QUOTE_NOTICE =
  "Oculto por reportes: solo lo ven quien lo publicó y el autor.";

/** Una página más de Quotes y a cuáles dio Me gusta quien mira. */
export type QuotePageResult =
  | { ok: true; page: ReaderQuotePage; likedQuoteIds: readonly string[] }
  | { ok: false; message: string };

/**
 * Añade una página sin repetir Quotes: si se publicó o borró alguno mientras tanto, la
 * primera página pudo cambiar.
 */
export function mergeReaderQuotes(
  shown: readonly ReaderQuote[],
  added: readonly ReaderQuote[],
): readonly ReaderQuote[] {
  const ids = new Set(shown.map((quote) => quote.id));
  return [...shown, ...added.filter((quote) => !ids.has(quote.id))];
}

export type ReaderQuoteLink =
  /** Navegación normal. */
  | { kind: "page"; href: string }
  /** Con un fragmento de texto: el navegador solo lo busca en una carga completa. */
  | { kind: "text-fragment"; href: string };

/**
 * Adónde lleva "Leer en…": un Quote destacado, a su ancla del lector; uno de un lector, a
 * la frase; si el fragmento ya no está, al inicio del capítulo.
 */
export function readerQuoteLink(quote: ReaderQuote): ReaderQuoteLink {
  const { bookSlug, chapterNumber, text } = quote;
  if (quote.fragmentMissing) {
    return { kind: "page", href: routes.chapter(bookSlug, chapterNumber) };
  }
  if (quote.isFeatured) {
    return {
      kind: "page",
      href: routes.chapterAtQuote(bookSlug, chapterNumber, quote.id),
    };
  }
  return {
    kind: "text-fragment",
    href: routes.chapterAtText(bookSlug, chapterNumber, text),
  };
}

/** Lo que puede hacer quien mira con un Quote (menú ⋯). */
export interface QuotePermissions {
  remove: boolean;
  report: boolean;
}

/**
 * El dueño borra el suyo; el autor modera los de lectores; los demás reportan. Un Quote
 * destacado ajeno solo lo quita quien gestiona ese libro, desde el Estudio. La base vuelve
 * a comprobarlo: esto solo decide qué opciones se muestran.
 */
export function quotePermissions(
  viewer: Viewer,
  quote: Pick<ReaderQuote, "owner" | "isFeatured">,
): QuotePermissions {
  if (viewer.kind === "anonymous") return { remove: false, report: false };
  const own = viewer.id === quote.owner.id;
  return {
    remove: own || (viewer.isAuthor && !quote.isFeatured),
    report: !own && !viewer.isAuthor,
  };
}

/** Texto del perfil sin Quotes, para su dueño o para los demás. */
export function emptyProfileQuotes(isOwn: boolean): string {
  return isOwn
    ? "Todavía no publicaste ningún Quote. Selecciona una frase mientras lees para citarla."
    : "Todavía no publicó ningún Quote.";
}

export const FOLLOWING_MESSAGES = {
  anonymous: "Entra para ver los Quotes de las personas que sigues.",
  followsNobody:
    "Todavía no sigues a nadie. Encuentra lectores en los comentarios y en los Quotes.",
  noQuotes: "Las personas que sigues todavía no publicaron ningún Quote.",
} as const;

/** Aviso sobre el Quote en su página de comentarios: oculto o sin su párrafo. */
export function quoteCommentsNotice(
  quote: Pick<QuotePageContext, "isHidden" | "fragmentMissing">,
): string | null {
  if (quote.isHidden) return HIDDEN_QUOTE_NOTICE;
  return quote.fragmentMissing ? FRAGMENT_MISSING_NOTICE : null;
}

/** Al cerrar los comentarios: al feed si está destacado; si no, al perfil de su dueño. */
export function quoteCommentsCloseHref(
  quote: Pick<QuotePageContext, "isFeatured" | "owner">,
): string {
  return quote.isFeatured || quote.owner.username === null
    ? routes.quotes()
    : routes.profile(quote.owner.username);
}
