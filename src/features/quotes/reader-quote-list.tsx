"use client";

import {
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";

import type { QuoteCursor, ReaderQuotePage } from "@/lib/domain/types";
import {
  ReaderQuoteCard,
  type ReaderQuotesValue,
} from "@/features/quotes/reader-quote-card";
import {
  mergeReaderQuotes,
  type QuotePageResult,
} from "@/features/quotes/reader-quote-model";

interface ReaderQuoteListProps {
  firstPage: ReaderQuotePage;
  /** Quién mira, sus Me gusta en la primera página y las acciones. */
  value: ReaderQuotesValue;
  loadPage: (cursor: QuoteCursor) => Promise<QuotePageResult>;
  /** Id del título de la lista. */
  labelledBy: string;
  /** Id del elemento que recibe el foco si se borra el último Quote. */
  focusFallbackId: string;
  showOwner: boolean;
  /** Disposición de las tarjetas; sin ella, una columna. */
  listClassName?: string;
  /** Lo que se muestra sin Quotes. */
  empty: ReactNode;
}

/** Lo cargado con "Ver más" y a qué Quote va el foco después. */
interface LoadedPages extends ReaderQuotePage {
  likedQuoteIds: ReadonlySet<string>;
  firstNewId: string | null;
}

/**
 * Quotes de lectores, del más nuevo al más antiguo. "Ver más" añade la página siguiente y
 * lleva el foco al primer Quote nuevo.
 */
export function ReaderQuoteList({
  firstPage,
  value,
  loadPage,
  labelledBy,
  focusFallbackId,
  showOwner,
  listClassName = "flex list-none flex-col gap-4 p-0",
  empty,
}: ReaderQuoteListProps) {
  // Aparte de la primera página, que el servidor puede refrescar.
  const [loaded, setLoaded] = useState<LoadedPages | null>(null);
  const [removedIds, setRemovedIds] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const listRef = useRef<HTMLUListElement>(null);
  const firstNewRef = useRef<HTMLLIElement>(null);

  const firstPageIds = new Set(firstPage.items.map((quote) => quote.id));
  const known = mergeReaderQuotes(firstPage.items, loaded?.items ?? []);
  const quotes = known.filter((quote) => !removedIds.has(quote.id));
  const next = loaded === null ? firstPage.next : loaded.next;

  useLayoutEffect(() => {
    if (loaded === null) return;
    // Sin Quotes nuevos, el botón pudo desaparecer: el foco va a la lista.
    const article = firstNewRef.current?.querySelector("article");
    (article ?? listRef.current)?.focus();
  }, [loaded]);

  if (quotes.length === 0 && next === null) return empty;

  function showMore(cursor: QuoteCursor) {
    setError(null);
    startTransition(async () => {
      const result = await loadPage(cursor);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      const merged = mergeReaderQuotes(known, result.page.items);
      // Un Quote de la primera página puede salir de ella si se publica otro.
      const { likedQuoteIds } = await value.viewerState;
      setLoaded({
        items: merged,
        next: result.page.next,
        likedQuoteIds: new Set([
          ...likedQuoteIds,
          ...(loaded?.likedQuoteIds ?? []),
          ...result.likedQuoteIds,
        ]),
        firstNewId: merged[known.length]?.id ?? null,
      });
    });
  }

  return (
    <>
      <ul
        ref={listRef}
        tabIndex={-1}
        aria-labelledby={labelledBy}
        className={listClassName}
      >
        {quotes.map((quote) => (
          <li
            key={quote.id}
            ref={quote.id === loaded?.firstNewId ? firstNewRef : undefined}
          >
            <ReaderQuoteCard
              quote={quote}
              value={value}
              likedOnLoad={
                firstPageIds.has(quote.id)
                  ? null
                  : (loaded?.likedQuoteIds.has(quote.id) ?? false)
              }
              showOwner={showOwner}
              focusFallbackId={focusFallbackId}
              onRemoved={(id) =>
                setRemovedIds((current) => new Set(current).add(id))
              }
            />
          </li>
        ))}
      </ul>
      {error !== null && (
        <p role="alert" className="mt-4 text-sm text-accent">
          {error}
        </p>
      )}
      {next !== null && (
        <button
          type="button"
          onClick={() => {
            if (!pending) showMore(next);
          }}
          // Sin `disabled`: al deshabilitarse perdería el foco si la carga falla.
          aria-disabled={pending}
          className="mt-4 min-h-11 cursor-pointer rounded-full border border-control bg-transparent px-6 text-sm font-semibold text-fg hover:border-fg aria-disabled:cursor-wait aria-disabled:opacity-70"
        >
          {pending ? "Cargando…" : "Ver más"}
        </button>
      )}
    </>
  );
}
