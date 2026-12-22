"use client";

import Link from "next/link";
import {
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
  type RefObject,
} from "react";
import {
  ChatIcon,
  ChevronDownIcon,
  QuoteMarkIcon,
  ShareIcon,
} from "@/components/ui/icons";
import { deepCoverColor } from "@/lib/color";
import { feedReasonLabel } from "@/lib/domain/for-you";
import type { Viewer } from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import {
  appendPage,
  FRAGMENT_MISSING_NOTICE,
  positionLabel,
  quoteReadLink,
  shouldPrefetch,
  shownOwner,
  startThisBook,
  withQuoteLike,
  type FeedItem,
  type FeedList,
  type FeedPageResult,
  type FeedScope,
} from "@/features/quotes/quote-feed-model";
import {
  QuoteLike,
  type ToggleQuoteLike,
} from "@/features/quotes/quote-like-button";
import {
  FeedHeader,
  FeedScopeButton,
  FeedTabLink,
} from "@/features/quotes/feed-tabs";
import { RailButton, RailLink } from "@/features/quotes/quote-rail";

/** Aviso bajo el fragmento: compartir, un Me gusta que no se guardó o una carga fallida. */
type FeedNotice =
  | { kind: "none" }
  | { kind: "copied" }
  | { kind: "shareError" }
  | { kind: "error"; message: string };

const NO_NOTICE: FeedNotice = { kind: "none" };

function noticeText(notice: FeedNotice): string {
  switch (notice.kind) {
    case "none":
      return "";
    case "copied":
      return "Enlace copiado";
    case "shareError":
      return "No se pudo compartir. Inténtalo de nuevo.";
    case "error":
      return notice.message;
  }
}

const LOADING_MORE = "Cargando más Quotes…";

const emptyLinkClassName =
  "inline-flex min-h-11 items-center rounded-full border border-white/45 px-6 text-[15px] text-snow no-underline";

const readLinkClassName =
  "flex h-[52px] items-center justify-center rounded-full bg-snow-soft text-[15px] font-semibold text-zinc-900 no-underline";

/** Una pestaña: lo cargado y en qué Quote va (igual a la longitud al llegar al final). */
interface FeedTab {
  list: FeedList;
  index: number;
}

interface BookTab extends FeedTab {
  bookId: string;
}

export type LoadFeedPage = (
  seen: readonly string[],
  bookId: string | null,
) => Promise<FeedPageResult>;

interface QuoteFeedProps {
  viewer: Viewer;
  /** La primera página de Para ti. Lo demás se pide con `loadPage`. */
  firstPage: FeedList;
  /** De la primera página, a cuáles dio Me gusta quien mira. */
  likedQuoteIds: readonly string[];
  toggleQuoteLike: ToggleQuoteLike;
  loadPage: LoadFeedPage;
}

/** Una página más: el foco sigue en el Quote actual y se avanza solo si se pidió. */
function withPage(tab: FeedTab, page: FeedList, advance: boolean): FeedTab {
  const list = appendPage(tab.list, page);
  const grew = list.items.length > tab.list.items.length;
  return { list, index: advance && grew ? tab.index + 1 : tab.index };
}

export function QuoteFeed({
  viewer,
  firstPage,
  likedQuoteIds,
  toggleQuoteLike,
  loadPage,
}: QuoteFeedProps) {
  // Lo que llega del servidor solo inicia el estado: un refresco (tras un Me gusta) no
  // debe reordenar lo que ya se está leyendo.
  const [forYou, setForYou] = useState<FeedTab>({ list: firstPage, index: 0 });
  const [book, setBook] = useState<BookTab | null>(null);
  const [likedIds, setLikedIds] = useState<ReadonlySet<string>>(
    () => new Set(likedQuoteIds),
  );
  const [notice, setNotice] = useState<FeedNotice>(NO_NOTICE);
  const [loading, startLoading] = useTransition();
  const endRef = useRef<HTMLHeadingElement>(null);

  const scope: FeedScope = book === null ? "for-you" : "this-book";
  const tab = book ?? forYou;
  const current = tab.list.items[tab.index] ?? null;
  const atEnd = current === null && !tab.list.hasMore;

  useLayoutEffect(() => {
    // El botón "Siguiente" desaparece al llegar al final: el foco va al aviso.
    if (atEnd) endRef.current?.focus();
  }, [atEnd]);

  if (scope === "for-you" && forYou.list.items.length === 0 && atEnd) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-night p-8 text-center text-snow">
        <p>Todavía no hay Quotes publicados.</p>
        <Link href={routes.quotesFollowing()} className={emptyLinkClassName}>
          Ver los de quienes sigues
        </Link>
        <Link href={routes.gallery()} className={emptyLinkClassName}>
          Ir a la galería
        </Link>
      </div>
    );
  }

  function setTab(update: (tab: FeedTab) => FeedTab) {
    if (book === null) setForYou(update);
    else setBook({ ...book, ...update(book) });
  }

  function load(
    target: { scope: FeedScope; bookId: string | null },
    seen: readonly string[],
    advance: boolean,
  ) {
    startLoading(async () => {
      const result = await loadPage(seen, target.bookId);
      if (!result.ok) {
        setNotice({ kind: "error", message: result.message });
        return;
      }
      setLikedIds((ids) => new Set([...ids, ...result.likedQuoteIds]));
      if (target.scope === "for-you") {
        setForYou((tab) => withPage(tab, result.page, advance));
        return;
      }
      // Si mientras tanto se cambió de pestaña o de libro, la página ya no sirve.
      setBook((tab) =>
        tab === null || tab.bookId !== target.bookId
          ? tab
          : { ...tab, ...withPage(tab, result.page, advance) },
      );
    });
  }

  function loadMore(advance: boolean) {
    load(
      { scope, bookId: book?.bookId ?? null },
      tab.list.items.map((item) => item.quoteId),
      advance,
    );
  }

  function goNext() {
    setNotice(NO_NOTICE);
    const nextIndex = tab.index + 1;
    if (nextIndex < tab.list.items.length) {
      setTab((current) => ({ ...current, index: nextIndex }));
      if (!loading && shouldPrefetch(tab.list, nextIndex)) loadMore(false);
      return;
    }
    if (tab.list.hasMore) {
      if (!loading) loadMore(true);
      return;
    }
    setTab((current) => ({ ...current, index: current.list.items.length }));
  }

  function selectScope(next: FeedScope) {
    setNotice(NO_NOTICE);
    if (next === "for-you") {
      setBook(null);
      return;
    }
    if (current === null || book !== null) return;
    setBook({ bookId: current.bookId, list: startThisBook(current), index: 0 });
    load(
      { scope: "this-book", bookId: current.bookId },
      [current.quoteId],
      false,
    );
  }

  async function share(item: FeedItem) {
    const url = new URL(
      quoteReadLink(item).href,
      window.location.origin,
    ).toString();
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: item.bookTitle, text: item.text, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setNotice({ kind: "copied" });
    } catch (error) {
      // Cerrar el diálogo de compartir no es un error.
      if (error instanceof DOMException && error.name === "AbortError") return;
      setNotice({ kind: "shareError" });
    }
  }

  const waitingForMore =
    current !== null && loading && tab.index === tab.list.items.length - 1;
  const status =
    waitingForMore && notice.kind === "none"
      ? LOADING_MORE
      : noticeText(notice);

  return (
    <div
      className="relative mx-auto flex min-h-dvh max-w-[480px] flex-col overflow-hidden bg-night text-snow-soft transition-colors duration-400"
      style={
        current
          ? { backgroundColor: deepCoverColor(current.coverColor) }
          : undefined
      }
    >
      <FeedHeader>
        <FeedScopeButton
          label="Para ti"
          selected={scope === "for-you"}
          onSelect={() => selectScope("for-you")}
        />
        <FeedTabLink href={routes.quotesFollowing()} label="Siguiendo" />
        <FeedScopeButton
          label="Este libro"
          selected={scope === "this-book"}
          onSelect={() => selectScope("this-book")}
        />
      </FeedHeader>

      {current === null ? (
        <FeedEnd scope={scope} headingRef={endRef} />
      ) : (
        <main className="flex flex-1 flex-col">
          <div className="mt-[130px] mr-[88px] ml-6">
            {scope === "for-you" && (
              <p className="mb-2 text-[13px] text-zinc-100">
                {feedReasonLabel(current.reason)}
              </p>
            )}
            <p className="mb-4 text-xs tracking-[0.1em] text-zinc-200 uppercase">
              Libro {current.bookNumberLabel} · {current.category} · Cap.{" "}
              {current.chapterNumber}
            </p>
            <blockquote className="font-serif text-[28px] leading-[1.3]">
              “{current.text}”
            </blockquote>
            <QuoteAuthorship item={current} />
            {current.fragmentMissing && (
              <p className="mt-4 text-sm text-zinc-200">
                {FRAGMENT_MISSING_NOTICE}
              </p>
            )}
          </div>

          <div className="absolute top-[300px] right-2.5 flex flex-col items-center gap-3.5">
            <QuoteLike
              key={current.quoteId}
              quoteId={current.quoteId}
              viewer={viewer}
              liked={likedIds.has(current.quoteId)}
              toggleQuoteLike={toggleQuoteLike}
              onSaved={(quoteId, liked) =>
                setLikedIds((ids) => withQuoteLike(ids, quoteId, liked))
              }
              onError={(message) => setNotice({ kind: "error", message })}
              onToggle={() => setNotice(NO_NOTICE)}
            />
            <RailLink
              label="Comentar"
              href={routes.quoteComments(current.quoteId)}
            >
              <ChatIcon size={24} />
            </RailLink>
            <RailLink
              label="Citar"
              href={routes.chapterCite(
                current.bookSlug,
                current.chapterNumber,
                current.text,
              )}
            >
              <QuoteMarkIcon size={24} />
            </RailLink>
            <RailButton label="Compartir" onClick={() => void share(current)}>
              <ShareIcon size={24} />
            </RailButton>
          </div>

          <div className="mt-auto flex flex-col gap-3 px-4 pb-5">
            <p
              role="status"
              className="min-h-5 text-center text-[13px] text-zinc-200"
            >
              {status}
            </p>
            <div>
              <p className="font-serif text-[22px]">{current.bookTitle}</p>
              <p className="mt-0.5 text-sm text-zinc-300">
                Capítulo {current.chapterNumber} · {current.chapterTitle}
              </p>
            </div>
            <ReadChapterLink item={current} />
            <div className="flex items-center justify-between">
              <span className="text-[13px] text-zinc-200">
                {positionLabel(tab.list, tab.index)} · desliza para ver más
              </span>
              <button
                type="button"
                onClick={goNext}
                aria-label="Siguiente fragmento"
                // Sin `disabled`: al deshabilitarse perdería el foco mientras carga.
                aria-disabled={waitingForMore}
                className="flex size-11 cursor-pointer items-center justify-center rounded-full border border-white/40 bg-transparent text-snow-soft aria-disabled:cursor-wait aria-disabled:opacity-70"
              >
                <ChevronDownIcon size={20} />
              </button>
            </div>
          </div>
        </main>
      )}
    </div>
  );
}

/** Quién publicó un Quote de lector y su nota. Los destacados del autor no lo llevan. */
function QuoteAuthorship({ item }: { item: FeedItem }) {
  const username = shownOwner(item);
  if (username === null) return null;
  return (
    <>
      <p className="mt-3 text-sm text-zinc-200">
        Publicado por{" "}
        <Link
          href={routes.profile(username)}
          className="inline-flex min-h-11 items-center text-snow underline underline-offset-2"
        >
          @{username}
        </Link>
      </p>
      {item.note !== null && (
        <p className="text-[15px] leading-relaxed text-zinc-100">{item.note}</p>
      )}
    </>
  );
}

/** Un fragmento de texto solo se busca en una carga completa: ahí va un `<a>`. */
function ReadChapterLink({ item }: { item: FeedItem }) {
  const link = quoteReadLink(item);
  if (link.kind === "text-fragment") {
    return (
      <a href={link.href} className={readLinkClassName}>
        Leer este capítulo
      </a>
    );
  }
  return (
    <Link href={link.href} className={readLinkClassName}>
      Leer este capítulo
    </Link>
  );
}

interface FeedEndProps {
  scope: FeedScope;
  headingRef: RefObject<HTMLHeadingElement | null>;
}

/** El final de una pestaña: ya no hay más Quotes que mostrar. */
function FeedEnd({ scope, headingRef }: FeedEndProps) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center text-snow">
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="font-serif text-[24px] font-normal"
      >
        {scope === "for-you"
          ? "Ya viste todos los Quotes por ahora"
          : "Ya viste todos los Quotes de este libro"}
      </h1>
      {scope === "for-you" ? (
        <Link href={routes.quotesFollowing()} className={emptyLinkClassName}>
          Ver los de quienes sigues
        </Link>
      ) : (
        <p className="text-zinc-300">Sigue con otros libros en Para ti.</p>
      )}
      <Link href={routes.gallery()} className={emptyLinkClassName}>
        Ir a los libros
      </Link>
    </main>
  );
}
