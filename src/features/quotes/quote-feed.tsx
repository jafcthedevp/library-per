"use client";

import { Link } from "@/components/ui/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
  type RefObject,
} from "react";
import { buttonClassName } from "@/components/ui/button-styles";
import { ConfirmStrip } from "@/components/ui/confirm-strip";
import { useSessionFlag } from "@/components/ui/use-session-flag";
import { cn } from "@/lib/cn";
import {
  ChatIcon,
  ChevronLeftIcon,
  QuoteMarkIcon,
  ShareIcon,
} from "@/components/ui/icons";
import { deepCoverColor } from "@/lib/color";
import type { Viewer } from "@/lib/domain/types";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { fillText } from "@/lib/i18n/format";
import { routes } from "@/lib/routes";
import {
  manageToneStyles,
  type ManageOption,
} from "@/features/comments/comment-manage";
import type { CommunityActionResult } from "@/features/comments/comment-model";
import { ownsArrowKeys } from "@/features/quotes/feed-keys";
import { FeedMenu } from "@/features/quotes/feed-menu";
import { GenreInvite } from "@/features/quotes/genre-invite";
import {
  feedMenuOptions,
  feedReasonLabel,
  isQuoteCommentsPath,
  positionLabel,
  quoteReadLink,
  quoteTextSize,
  shouldPrefetch,
  shownOwner,
  sourceLabel,
  startThisBook,
  withoutOwner,
  withPage,
  withQuoteLike,
  type FeedItem,
  type FeedList,
  type FeedPageResult,
  type FeedScope,
  type FeedTab,
  type QuoteTextSize,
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
import { QuoteStage } from "@/features/quotes/quote-stage";
import {
  useInternalPathname,
  useLocalizePath,
} from "@/lib/i18n/language-context";

/** Aviso bajo el fragmento: lo que acaba de pasar o por qué algo no se guardó. */
type FeedNotice =
  | { kind: "none" }
  | { kind: "copied" }
  | { kind: "shareError" }
  | { kind: "info"; message: string }
  | { kind: "error"; message: string };

const NO_NOTICE: FeedNotice = { kind: "none" };

type FeedTexts = Pick<Dictionary, "quotes" | "categories">;

function noticeText(notice: FeedNotice, texts: FeedTexts["quotes"]): string {
  switch (notice.kind) {
    case "none":
      return "";
    case "copied":
      return texts.copied;
    case "shareError":
      return texts.shareFailed;
    case "info":
    case "error":
      return notice.message;
  }
}

const styles = manageToneStyles.dark;

/** Cerrar la invitación de géneros vale para lo que dure la pestaña abierta. */
const GENRE_INVITE_KEY = "para-ti-invitacion-generos";

const textSizeClassNames: Record<QuoteTextSize, string> = {
  short: "lg:text-[clamp(38px,4vw,52px)]",
  medium: "lg:text-[clamp(32px,2.9vw,40px)]",
  long: "lg:text-[32px]",
};

interface BookTab extends FeedTab {
  bookId: string;
}

export type LoadFeedPage = (
  seen: readonly string[],
  bookId: string | null,
) => Promise<FeedPageResult>;

/** Lo que el menú ⋯ puede hacer (Server Actions). */
export interface FeedActions {
  dismiss: (quoteId: string) => Promise<CommunityActionResult>;
  undoDismiss: (quoteId: string) => Promise<CommunityActionResult>;
  mute: (profileId: string) => Promise<CommunityActionResult>;
  report: (quoteId: string) => Promise<CommunityActionResult>;
}

/** Qué confirmación se muestra bajo el Quote actual. */
type Confirming = "none" | "mute" | "report";

/** Adónde va el foco después de un cambio que quita lo que lo tenía. */
type FocusTarget = "quote" | "strip" | "menu";

interface QuoteFeedProps {
  texts: FeedTexts;
  viewer: Viewer;
  /** La primera página de Para ti. Lo demás se pide con `loadPage`. */
  firstPage: FeedList;
  /** De la primera página, a cuáles dio Me gusta quien mira. */
  likedQuoteIds: readonly string[];
  /** Con sesión y sin señales: invitar a elegir géneros (se puede cerrar). */
  inviteToPickGenres: boolean;
  toggleQuoteLike: ToggleQuoteLike;
  loadPage: LoadFeedPage;
  actions: FeedActions;
}

export function QuoteFeed({
  texts: feedTexts,
  viewer,
  firstPage,
  likedQuoteIds,
  inviteToPickGenres,
  toggleQuoteLike,
  loadPage,
  actions,
}: QuoteFeedProps) {
  const texts = feedTexts.quotes;
  const localizePath = useLocalizePath();
  const router = useRouter();
  // Lo que llega del servidor solo inicia el estado: un refresco (tras un Me gusta) no
  // debe reordenar lo que ya se está leyendo.
  const [forYou, setForYou] = useState<FeedTab>({ list: firstPage, index: 0 });
  const [book, setBook] = useState<BookTab | null>(null);
  const [likedIds, setLikedIds] = useState<ReadonlySet<string>>(
    () => new Set(likedQuoteIds),
  );
  const [notice, setNotice] = useState<FeedNotice>(NO_NOTICE);
  const [loading, startLoading] = useTransition();
  const [acting, startActing] = useTransition();
  const [confirming, setConfirming] = useState<Confirming>("none");
  const [dismissedIds, setDismissedIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  // Un número nuevo en cada petición, para volver a enfocar aunque el destino se repita.
  const [focusRequest, setFocusRequest] = useState<{
    target: FocusTarget;
    n: number;
  } | null>(null);
  const endRef = useRef<HTMLHeadingElement>(null);
  const quoteRef = useRef<HTMLDivElement>(null);
  const previousRef = useRef<HTMLButtonElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  const [inviteClosed, closeInvite] = useSessionFlag(GENRE_INVITE_KEY, true);

  const scope: FeedScope = book === null ? "for-you" : "this-book";
  const showInvite = scope === "for-you" && inviteToPickGenres && !inviteClosed;
  const tab = book ?? forYou;
  const current = tab.list.items[tab.index] ?? null;
  const atEnd = current === null && !tab.list.hasMore;
  // Los comentarios se abren en un panel (`@panel`) y el feed sigue montado detrás.
  const commentsOpen = isQuoteCommentsPath(useInternalPathname());
  // Se anuncia al avanzar o volver; al entrar, el lector de pantalla ya lee la página.
  const [announced, setAnnounced] = useState("");

  useLayoutEffect(() => {
    // El botón "Siguiente" desaparece al llegar al final: el foco va al aviso.
    if (atEnd) endRef.current?.focus();
  }, [atEnd]);

  useLayoutEffect(() => {
    if (focusRequest === null) return;
    const targets = {
      quote: quoteRef.current ?? endRef.current,
      strip: stripRef.current,
      menu: menuButtonRef.current ?? quoteRef.current,
    };
    targets[focusRequest.target]?.focus();
  }, [focusRequest]);

  const onArrow = useEffectEvent((event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
      return;
    if (event.defaultPrevented || ownsArrowKeys(event.target)) return;
    if (event.key === "ArrowRight" && current !== null) goNext();
    if (event.key === "ArrowLeft" && tab.index > 0) goPrevious();
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => onArrow(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  if (scope === "for-you" && firstPage.items.length === 0 && atEnd) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-canvas p-8 text-center text-fg lg:min-h-[60vh]">
        <p>{texts.empty}</p>
        <Link
          href={routes.quotesFollowing()}
          className={buttonClassName("secondary")}
        >
          {texts.seeFollowing}
        </Link>
        <Link href={routes.gallery()} className={buttonClassName("secondary")}>
          {texts.seeGallery}
        </Link>
      </main>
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

  function focusAfterRender(target: FocusTarget) {
    setFocusRequest((request) => ({ target, n: (request?.n ?? 0) + 1 }));
  }

  function dismiss(item: FeedItem) {
    setNotice(NO_NOTICE);
    setDismissedIds((ids) => new Set(ids).add(item.quoteId));
    focusAfterRender("strip");
    startActing(async () => {
      const result = await actions.dismiss(item.quoteId);
      if (result.ok) return;
      setDismissedIds((ids) => {
        const next = new Set(ids);
        next.delete(item.quoteId);
        return next;
      });
      setNotice({ kind: "error", message: result.message });
      focusAfterRender("quote");
    });
  }

  function undoDismiss(item: FeedItem) {
    setNotice(NO_NOTICE);
    startActing(async () => {
      const result = await actions.undoDismiss(item.quoteId);
      if (!result.ok) {
        setNotice({ kind: "error", message: result.message });
        return;
      }
      setDismissedIds((ids) => {
        const next = new Set(ids);
        next.delete(item.quoteId);
        return next;
      });
      focusAfterRender("quote");
    });
  }

  function mute(item: FeedItem, username: string) {
    startActing(async () => {
      const result = await actions.mute(item.owner.id);
      setConfirming("none");
      if (!result.ok) {
        setNotice({ kind: "error", message: result.message });
        focusAfterRender("menu");
        return;
      }
      const ownerId = item.owner.id;
      const nextForYou = withoutOwner(forYou, ownerId);
      const nextBook =
        book === null ? null : { ...book, ...withoutOwner(book, ownerId) };
      setForYou(nextForYou);
      setBook(nextBook);
      setNotice({ kind: "info", message: fillText(texts.muted, { username }) });
      focusAfterRender("quote");
      // Si no queda nada cargado pero la base tiene más, se pide la página siguiente.
      const nextTab = nextBook ?? nextForYou;
      if (nextTab.index >= nextTab.list.items.length && nextTab.list.hasMore) {
        load(
          { scope, bookId: nextBook?.bookId ?? null },
          nextTab.list.items.map((quote) => quote.quoteId),
          false,
        );
      }
    });
  }

  function report(item: FeedItem) {
    startActing(async () => {
      const result = await actions.report(item.quoteId);
      setConfirming("none");
      setNotice(
        result.ok
          ? { kind: "info", message: texts.reported }
          : { kind: "error", message: result.message },
      );
      focusAfterRender("menu");
    });
  }

  function menuOptions(item: FeedItem): ManageOption[] {
    const allowed = feedMenuOptions(viewer, item);
    const options: ManageOption[] = [];
    if (allowed.dismiss) {
      options.push({
        label: texts.notInterested,
        onSelect: () => dismiss(item),
      });
    }
    const username = allowed.muteUsername;
    if (username !== null) {
      options.push({
        label: fillText(texts.mute, { username }),
        onSelect: () => {
          setNotice(NO_NOTICE);
          setConfirming("mute");
        },
      });
    }
    if (allowed.report) {
      options.push({
        label: texts.report,
        onSelect: () => {
          setNotice(NO_NOTICE);
          setConfirming("report");
        },
      });
    }
    return options;
  }

  function cancelConfirm() {
    setConfirming("none");
    focusAfterRender("menu");
  }

  /** Cambiar de Quote cierra sus comentarios: el panel es siempre del que se ve. */
  function leaveQuote() {
    setNotice(NO_NOTICE);
    setConfirming("none");
    if (commentsOpen) router.back();
  }

  function announce(item: FeedItem | undefined) {
    if (item) setAnnounced(`${item.text} ${item.bookTitle}`);
  }

  function goNext() {
    const nextIndex = tab.index + 1;
    if (nextIndex < tab.list.items.length) {
      leaveQuote();
      announce(tab.list.items[nextIndex]);
      setTab((current) => ({ ...current, index: nextIndex }));
      if (!loading && shouldPrefetch(tab.list, nextIndex)) loadMore(false);
      return;
    }
    if (tab.list.hasMore) {
      if (loading) return;
      leaveQuote();
      loadMore(true);
      return;
    }
    leaveQuote();
    setTab((current) => ({ ...current, index: current.list.items.length }));
  }

  function goPrevious() {
    const previousIndex = tab.index - 1;
    if (previousIndex < 0) return;
    leaveQuote();
    announce(tab.list.items[previousIndex]);
    // En el primero (o al salir del final) el botón pulsado desaparece.
    if (
      atEnd ||
      (previousIndex === 0 && document.activeElement === previousRef.current)
    ) {
      focusAfterRender("quote");
    }
    setTab((current) => ({ ...current, index: previousIndex }));
  }

  function selectScope(next: FeedScope) {
    if (next === scope) return;
    if (next === "for-you") {
      leaveQuote();
      setBook(null);
      return;
    }
    if (current === null) return;
    leaveQuote();
    setBook({ bookId: current.bookId, list: startThisBook(current), index: 0 });
    load(
      { scope: "this-book", bookId: current.bookId },
      [current.quoteId],
      false,
    );
  }

  async function share(item: FeedItem) {
    const url = new URL(
      localizePath(quoteReadLink(item).href),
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
      ? texts.loading
      : noticeText(notice, texts);

  return (
    <div
      data-feed
      // En móvil el Quote va sobre el color de su libro; en escritorio, sobre su imagen.
      data-cover={current ? true : undefined}
      className="relative mx-auto flex min-h-dvh w-full max-w-[480px] flex-col overflow-hidden bg-canvas text-fg transition-colors duration-400 lg:min-h-0 lg:max-w-none lg:overflow-visible lg:bg-transparent!"
      style={
        current
          ? { backgroundColor: deepCoverColor(current.coverColor) }
          : undefined
      }
    >
      <h1
        lang={book === null ? undefined : "es"}
        className={cn(
          "sr-only",
          book !== null &&
            "text-center font-display text-[32px] leading-tight lg:not-sr-only",
        )}
      >
        {book === null ? texts.title : (book.list.items[0]?.bookTitle ?? "")}
      </h1>
      <FeedHeader texts={texts}>
        <FeedScopeButton
          label={texts.forYou}
          selected={scope === "for-you"}
          onSelect={() => selectScope("for-you")}
        />
        <FeedTabLink href={routes.quotesFollowing()} label={texts.following} />
        <FeedScopeButton
          label={texts.thisBook}
          selected={scope === "this-book"}
          onSelect={() => selectScope("this-book")}
        />
      </FeedHeader>
      <p aria-live="polite" className="sr-only">
        {announced}
      </p>

      {current === null ? (
        atEnd ? (
          <FeedEnd
            texts={texts}
            scope={scope}
            headingRef={endRef}
            onPrevious={tab.index > 0 ? goPrevious : null}
          />
        ) : (
          <main className="flex flex-1 items-center justify-center p-8 lg:min-h-[50vh]">
            <p role="status" className="text-fg-soft">
              {texts.loading}
            </p>
          </main>
        )
      ) : (
        <main className="flex flex-1 flex-col pb-5 lg:block lg:pt-3">
          {showInvite && !dismissedIds.has(current.quoteId) && (
            <GenreInvite
              texts={texts}
              onClose={() => {
                closeInvite();
                focusAfterRender("quote");
              }}
            />
          )}
          <QuoteStage
            tab={tab}
            commentsOpen={commentsOpen}
            position={positionLabel(tab.list, tab.index, texts)}
            labels={texts}
            waitingForMore={waitingForMore}
            previousRef={previousRef}
            onPrevious={goPrevious}
            onNext={goNext}
          >
            <div
              className={cn(
                "flex flex-1 flex-col lg:min-h-(--stage) lg:w-(--open) lg:animate-quote-in lg:p-9 lg:pt-8 xl:p-11 xl:pt-9",
                !showInvite && "pt-[70px]",
                showInvite && "pt-5",
              )}
            >
              {dismissedIds.has(current.quoteId) ? (
                <div
                  ref={stripRef}
                  tabIndex={-1}
                  className="mx-6 flex flex-col items-start gap-3 lg:m-auto lg:items-center lg:rounded-3xl lg:p-6"
                >
                  <p className="text-[17px] text-fg">{texts.dismissed}</p>
                  <button
                    type="button"
                    // Nunca se deshabilita: las Server Actions van en orden, así que se puede
                    // deshacer mientras aún se guarda.
                    onClick={() => undoDismiss(current)}
                    className={`min-h-11 cursor-pointer rounded-full border px-5 text-sm font-semibold ${styles.button}`}
                  >
                    {texts.undo}
                  </button>
                </div>
              ) : (
                <>
                  <div
                    ref={quoteRef}
                    tabIndex={-1}
                    className="mr-[88px] ml-6 outline-offset-4 lg:mx-0 lg:flex lg:flex-1 lg:flex-col"
                  >
                    {scope === "for-you" && (
                      <p className="mb-2 text-[13px] text-fg lg:text-[15px]">
                        {feedReasonLabel(current.reason, feedTexts)}
                      </p>
                    )}
                    <p className="mb-4 text-xs tracking-[0.1em] text-fg-soft uppercase">
                      {sourceLabel(current, feedTexts)}
                    </p>
                    <blockquote
                      lang="es"
                      className={cn(
                        "font-serif text-[28px] leading-[1.3] lg:my-auto lg:max-w-[760px] lg:py-4 lg:leading-[1.2] lg:text-pretty",
                        textSizeClassNames[quoteTextSize(current.text)],
                      )}
                    >
                      “{current.text}”
                    </blockquote>
                    <QuoteAuthorship item={current} label={texts.publishedBy} />
                    {current.fragmentMissing && (
                      <p className="mt-4 text-sm text-fg-soft">
                        {texts.fragmentMissing}
                      </p>
                    )}
                    {confirming !== "none" && (
                      <ConfirmStrip
                        question={
                          confirming === "report"
                            ? texts.reportQuestion
                            : fillText(texts.muteQuestion, {
                                username: shownOwner(current) ?? "",
                              })
                        }
                        confirmLabel={
                          confirming === "report"
                            ? texts.report
                            : texts.muteConfirm
                        }
                        onConfirm={() => {
                          const username = shownOwner(current);
                          if (confirming === "report") report(current);
                          else if (username !== null) mute(current, username);
                        }}
                        onCancel={cancelConfirm}
                        pending={acting}
                        className="mt-4 text-sm"
                        buttonClassName={styles.button}
                      />
                    )}
                  </div>

                  <div className="mt-auto flex flex-col gap-3 px-4 pt-6 lg:mt-5 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between lg:gap-x-6 lg:rounded-[24px] lg:border lg:border-white/20 lg:bg-night/70 lg:px-6 lg:py-4.5 lg:backdrop-blur-[20px]">
                    <div lang="es">
                      <p className="font-display text-[22px] lg:text-[26px] lg:leading-tight">
                        {current.bookTitle}
                      </p>
                      <p className="mt-0.5 text-sm text-fg-soft">
                        {fillText(texts.chapter, {
                          number: current.chapterNumber,
                          title: current.chapterTitle,
                        })}
                      </p>
                    </div>
                    <ReadChapterLink item={current} label={texts.read} />
                  </div>
                </>
              )}
            </div>
          </QuoteStage>

          {!dismissedIds.has(current.quoteId) && (
            <div
              role="group"
              aria-label={texts.actions}
              data-theme="dark"
              className="absolute top-[240px] right-2.5 flex flex-col items-center gap-3.5 text-fg lg:static lg:mx-auto lg:mt-3.5 lg:w-fit lg:flex-row lg:gap-1 lg:rounded-full lg:bg-surface lg:px-2 lg:py-1"
            >
              <QuoteLike
                key={current.quoteId}
                texts={texts}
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
                label={texts.comment}
                href={routes.quoteComments(current.quoteId)}
                scroll={false}
              >
                <ChatIcon size={24} />
              </RailLink>
              <RailLink
                label={texts.cite}
                href={routes.chapterCite(
                  current.bookSlug,
                  current.chapterNumber,
                  current.text,
                )}
              >
                <QuoteMarkIcon size={24} />
              </RailLink>
              <RailButton
                label={texts.share}
                onClick={() => void share(current)}
              >
                <ShareIcon size={24} />
              </RailButton>
              <FeedMenu
                texts={texts}
                options={menuOptions(current)}
                pending={acting}
                buttonRef={menuButtonRef}
              />
            </div>
          )}
          <p
            role="status"
            className="mt-2 min-h-5 px-4 text-center text-[13px] text-snow lg:text-fg-soft"
          >
            {status}
          </p>
        </main>
      )}
    </div>
  );
}

/** Quién publicó un Quote de lector y su nota. Los destacados del autor no lo llevan. */
function QuoteAuthorship({ item, label }: { item: FeedItem; label: string }) {
  const username = shownOwner(item);
  if (username === null) return null;
  return (
    <>
      <p className="mt-3 text-sm text-fg-soft">
        {label}{" "}
        <Link
          href={routes.profile(username)}
          className="inline-flex min-h-11 items-center text-fg underline underline-offset-2"
        >
          @{username}
        </Link>
      </p>
      {item.note !== null && (
        <p className="text-[15px] leading-relaxed text-fg lg:max-w-[760px]">
          {item.note}
        </p>
      )}
    </>
  );
}

const readLinkClassName =
  "flex h-[52px] items-center justify-center rounded-full bg-fg text-[15px] font-semibold text-canvas no-underline lg:h-11 lg:px-6 lg:text-sm";

/** Un fragmento de texto solo se busca en una carga completa: ahí va un `<a>`. */
function ReadChapterLink({ item, label }: { item: FeedItem; label: string }) {
  const link = quoteReadLink(item);
  const localizePath = useLocalizePath();
  if (link.kind === "text-fragment") {
    return (
      <a href={localizePath(link.href)} className={readLinkClassName}>
        {label}
      </a>
    );
  }
  return (
    <Link href={link.href} className={readLinkClassName}>
      {label}
    </Link>
  );
}

interface FeedEndProps {
  texts: FeedTexts["quotes"];
  scope: FeedScope;
  headingRef: RefObject<HTMLHeadingElement | null>;
  /** `null` si no hay ningún Quote al que volver. */
  onPrevious: (() => void) | null;
}

/** El final de una pestaña: ya no hay más Quotes que mostrar. */
function FeedEnd({ texts, scope, headingRef, onPrevious }: FeedEndProps) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center lg:min-h-[55vh] lg:animate-quote-in">
      <h2
        ref={headingRef}
        tabIndex={-1}
        className="font-display text-[24px] lg:text-[42px] lg:leading-tight"
      >
        {scope === "for-you" ? texts.end : texts.endOfBook}
      </h2>
      {scope === "this-book" && (
        <p className="text-fg-soft">{texts.endOfBookNote}</p>
      )}
      <div className="flex flex-col items-center gap-4 lg:flex-row">
        {onPrevious !== null && (
          <button
            type="button"
            onClick={onPrevious}
            className={cn(buttonClassName("secondary"), "gap-2")}
          >
            <ChevronLeftIcon size={18} />
            {texts.previous}
          </button>
        )}
        {scope === "for-you" && (
          <Link
            href={routes.quotesFollowing()}
            className={buttonClassName("secondary")}
          >
            {texts.seeFollowing}
          </Link>
        )}
        <Link href={routes.gallery()} className={buttonClassName("secondary")}>
          {texts.seeBooks}
        </Link>
      </div>
    </main>
  );
}
