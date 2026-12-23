"use client";

import { Link } from "@/components/ui/link";
import {
  Suspense,
  use,
  useOptimistic,
  useRef,
  useState,
  useTransition,
  type RefObject,
} from "react";

import { Avatar } from "@/components/ui/avatar";
import { ConfirmStrip } from "@/components/ui/confirm-strip";
import { cn } from "@/lib/cn";
import { formatShortDate } from "@/lib/domain/books";
import type { QuoteLikesViewerState, ReaderQuote } from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import { quoteCardColor } from "@/features/cite/cite-model";
import { avatarToneFor } from "@/features/comments/avatar-tone";
import { AuthorName } from "@/features/comments/comment-item";
import {
  CommentMenuPlaceholder,
  ManageMenu,
  manageToneStyles,
  type ManageOption,
} from "@/features/comments/comment-manage";
import {
  likeCountShown,
  likeLabel,
  REPORT_THANKS,
  type CommunityActionResult,
} from "@/features/comments/comment-model";
import { FRAGMENT_MISSING_NOTICE } from "@/features/quotes/quote-feed-model";
import {
  DELETE_FEATURED_QUOTE_QUESTION,
  DELETE_QUOTE_QUESTION,
  HIDDEN_QUOTE_NOTICE,
  quotePermissions,
  readerQuoteLink,
  REPORT_QUOTE_QUESTION,
} from "@/features/quotes/reader-quote-model";
import {
  useInternalPathname,
  useLocalizePath,
} from "@/lib/i18n/language-context";

/** Lo que una lista de Quotes de lectores necesita (lo arma `readerQuotesFor`). */
export interface ReaderQuotesValue {
  /** Quién mira y sus Me gusta en la primera página; llega fuera de la caché. */
  viewerState: Promise<QuoteLikesViewerState>;
  toggleQuoteLike: (
    quoteId: string,
    liked: boolean,
  ) => Promise<CommunityActionResult>;
  removeQuote: (quoteId: string) => Promise<CommunityActionResult>;
  reportQuote: (quoteId: string) => Promise<CommunityActionResult>;
}

interface ReaderQuoteCardProps {
  quote: ReaderQuote;
  value: ReaderQuotesValue;
  /**
   * Si quien mira ya le dio Me gusta. `null` en la primera página: lo dice `viewerState`.
   */
  likedOnLoad: boolean | null;
  /** Con el nombre de quien lo publicó (Siguiendo); en un perfil sobra. */
  showOwner: boolean;
  /** El foco va a `focusFallbackId` si al borrarlo no queda otro Quote en la lista. */
  focusFallbackId: string;
  onRemoved: (quoteId: string) => void;
}

const styles = manageToneStyles.dark;
const actionClassName =
  "inline-flex min-h-11 items-center px-2 text-inherit no-underline hover:text-snow";

type Mode = "view" | "delete" | "report";
type Notice = { tone: "info" | "error"; text: string };

/** Adónde va el foco al borrar: al Quote siguiente, al anterior o al título de la lista. */
function focusTargetAfterRemoval(
  article: HTMLElement,
  fallbackId: string,
): HTMLElement | null {
  const item = article.closest("li");
  const neighbor =
    item?.nextElementSibling?.querySelector("article") ??
    item?.previousElementSibling?.querySelector("article");
  return neighbor instanceof HTMLElement
    ? neighbor
    : document.getElementById(fallbackId);
}

/** Un Quote de un lector: la frase en su color, su nota y lo que se puede hacer con él. */
export function ReaderQuoteCard({
  quote,
  value,
  likedOnLoad,
  showOwner,
  focusFallbackId,
  onRemoved,
}: ReaderQuoteCardProps) {
  const [mode, setMode] = useState<Mode>("view");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pending, startTransition] = useTransition();
  const articleRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  function ask(next: Exclude<Mode, "view">) {
    setNotice(null);
    setMode(next);
  }

  function backToMenu() {
    setMode("view");
    menuButtonRef.current?.focus();
  }

  function runConfirmed(action: Exclude<Mode, "view">) {
    startTransition(async () => {
      const result =
        action === "delete"
          ? await value.removeQuote(quote.id)
          : await value.reportQuote(quote.id);
      if (!result.ok) {
        setNotice({ tone: "error", text: result.message });
        backToMenu();
        return;
      }
      if (action === "report") {
        setNotice({ tone: "info", text: REPORT_THANKS });
        backToMenu();
        return;
      }
      const article = articleRef.current;
      if (article) focusTargetAfterRemoval(article, focusFallbackId)?.focus();
      onRemoved(quote.id);
    });
  }

  const time = (
    <time dateTime={quote.createdAt}>{formatShortDate(quote.createdAt)}</time>
  );

  return (
    <article
      ref={articleRef}
      tabIndex={-1}
      className="rounded-2xl border border-zinc-800 bg-night-raised p-4"
    >
      <div className="mb-3 flex items-center gap-2.5 text-zinc-400">
        {showOwner && (
          <Avatar
            reader={quote.owner}
            size="md"
            toneClassName={avatarToneFor(quote.owner, "dark")}
          />
        )}
        <p className="min-w-0 flex-1 text-[13px]">
          {showOwner && (
            <>
              <span className="text-snow">
                <AuthorName reader={quote.owner} tone="dark" />
              </span>{" "}
              ·{" "}
            </>
          )}
          {time}
        </p>
        <Suspense fallback={<CommentMenuPlaceholder />}>
          <QuoteMenu
            quote={quote}
            value={value}
            pending={pending}
            buttonRef={menuButtonRef}
            onAsk={ask}
          />
        </Suspense>
      </div>

      <figure
        className="flex flex-col gap-4 rounded-xl p-5 text-white"
        style={{ backgroundColor: quoteCardColor(quote.color) }}
      >
        <blockquote className="font-serif text-[22px] leading-[1.35] break-words">
          “{quote.text}”
        </blockquote>
        <figcaption className="text-[13px]">
          <QuoteSource quote={quote} />
        </figcaption>
      </figure>

      {quote.isHidden && (
        <p className="mt-3 text-sm text-rose">{HIDDEN_QUOTE_NOTICE}</p>
      )}
      {quote.fragmentMissing && (
        <p className="mt-3 text-sm text-zinc-400">{FRAGMENT_MISSING_NOTICE}</p>
      )}
      {quote.note !== null && (
        <p className="mt-3 text-[15px] leading-relaxed break-words whitespace-pre-line text-zinc-200">
          {quote.note}
        </p>
      )}

      <div className="mt-1.5 -ml-2 flex flex-wrap items-center gap-x-3 text-[13px] text-zinc-400">
        {!quote.isHidden && (
          <Suspense
            fallback={
              <span className={actionClassName}>
                {likeLabel(quote.likeCount)}
              </span>
            }
          >
            <ReaderQuoteLike
              quote={quote}
              value={value}
              likedOnLoad={likedOnLoad}
            />
          </Suspense>
        )}
        <Link href={routes.quoteComments(quote.id)} className={actionClassName}>
          Comentarios
        </Link>
      </div>

      {mode !== "view" && (
        <ConfirmStrip
          question={
            mode === "report"
              ? REPORT_QUOTE_QUESTION
              : quote.isFeatured
                ? DELETE_FEATURED_QUOTE_QUESTION
                : DELETE_QUOTE_QUESTION
          }
          confirmLabel={mode === "delete" ? "Borrar" : "Reportar"}
          onConfirm={() => runConfirmed(mode)}
          onCancel={backToMenu}
          pending={pending}
          className="mt-2 text-[13px]"
          buttonClassName={styles.button}
        />
      )}
      {notice !== null && (
        <p
          role={notice.tone === "error" ? "alert" : "status"}
          className={cn(
            "mt-1.5 text-[13px]",
            notice.tone === "error" ? styles.error : styles.info,
          )}
        >
          {notice.text}
        </p>
      )}
    </article>
  );
}

/** Libro y capítulo, con el enlace a la frase. */
function QuoteSource({ quote }: { quote: ReaderQuote }) {
  const link = readerQuoteLink(quote);
  const localizePath = useLocalizePath();
  const label = `${quote.bookTitle} · Capítulo ${quote.chapterNumber}`;
  const className =
    "inline-flex min-h-11 items-center text-white underline decoration-white/50 underline-offset-4 hover:decoration-white";
  // Un fragmento de texto solo funciona en una carga completa de la página.
  return link.kind === "text-fragment" ? (
    <a href={localizePath(link.href)} className={className}>
      {label}
    </a>
  ) : (
    <Link href={link.href} className={className}>
      {label}
    </Link>
  );
}

function QuoteMenu({
  quote,
  value,
  pending,
  buttonRef,
  onAsk,
}: {
  quote: ReaderQuote;
  value: ReaderQuotesValue;
  pending: boolean;
  buttonRef: RefObject<HTMLButtonElement | null>;
  onAsk: (mode: Exclude<Mode, "view">) => void;
}) {
  const { viewer } = use(value.viewerState);
  const permissions = quotePermissions(viewer, quote);
  const options: ManageOption[] = [];
  if (permissions.report) {
    options.push({ label: "Reportar", onSelect: () => onAsk("report") });
  }
  if (permissions.remove) {
    options.push({ label: "Borrar", onSelect: () => onAsk("delete") });
  }
  return (
    <ManageMenu
      label={`Más acciones · Quote de ${quote.owner.displayName}`}
      options={options}
      pending={pending}
      tone="dark"
      buttonRef={buttonRef}
    />
  );
}

/**
 * Me gusta con su número. Sin sesión lleva a entrar; con sesión cambia al instante y
 * vuelve atrás si la acción falla.
 */
function ReaderQuoteLike({
  quote,
  value,
  likedOnLoad,
}: Pick<ReaderQuoteCardProps, "quote" | "value" | "likedOnLoad">) {
  const { viewer, likedQuoteIds } = use(value.viewerState);
  const likedOnServer = likedOnLoad ?? likedQuoteIds.includes(quote.id);
  // Lo cargado con "Ver más" no se vuelve a leer: aquí queda el último cambio guardado.
  const [saved, setSaved] = useState<boolean | null>(null);
  const [liked, showLiked] = useOptimistic(saved ?? likedOnServer);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const pathname = useInternalPathname();

  if (viewer.kind === "anonymous") {
    const label = likeLabel(quote.likeCount);
    return (
      <Link
        href={routes.signIn(pathname)}
        aria-label={`${label}. Entra para dar Me gusta`}
        className={actionClassName}
      >
        {label}
      </Link>
    );
  }

  function toggle() {
    const next = !liked;
    setError(null);
    startTransition(async () => {
      showLiked(next);
      const result = await value.toggleQuoteLike(quote.id, next);
      if (result.ok) startTransition(() => setSaved(next));
      else setError(result.message);
    });
  }

  return (
    <>
      <button
        type="button"
        aria-pressed={liked}
        onClick={toggle}
        className={cn(
          actionClassName,
          "cursor-pointer border-0 bg-transparent",
          liked && "font-semibold text-rose",
        )}
      >
        {likeLabel(likeCountShown(quote.likeCount, likedOnServer, liked))}
      </button>
      {error !== null && (
        <span role="alert" className={styles.error}>
          {error}
        </span>
      )}
    </>
  );
}
