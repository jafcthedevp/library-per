"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  ChatIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  HeartIcon,
  QuoteMarkIcon,
  ShareIcon,
} from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { deepCoverColor } from "@/lib/color";
import { routes } from "@/lib/routes";
import {
  nextIndex,
  visibleItems,
  type FeedItem,
  type FeedScope,
} from "@/features/quotes/quote-feed-model";

const SCOPES: readonly { id: FeedScope; label: string }[] = [
  { id: "for-you", label: "Para ti" },
  { id: "this-book", label: "Este libro" },
];

type ShareStatus = "idle" | "copied" | "error";

export function QuoteFeed({ items }: { items: readonly FeedItem[] }) {
  const [scope, setScope] = useState<FeedScope>("for-you");
  const [anchorBook, setAnchorBook] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [liked, setLiked] = useState<ReadonlySet<string>>(new Set());
  const [shareStatus, setShareStatus] = useState<ShareStatus>("idle");

  const visible = visibleItems(items, scope, anchorBook);
  const current = visible[Math.min(index, visible.length - 1)];

  if (!current) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-night p-8 text-center text-snow">
        <p>Todavía no hay Quotes publicados.</p>
        <Link
          href={routes.gallery()}
          className="inline-flex min-h-11 items-center rounded-full border border-white/45 px-6 text-[15px] text-snow no-underline"
        >
          Ir a la galería
        </Link>
      </div>
    );
  }

  const isLiked = liked.has(current.quoteId);
  const position = visible.indexOf(current) + 1;

  function selectScope(next: FeedScope) {
    if (!current) return;
    setScope(next);
    setAnchorBook(next === "this-book" ? current.bookSlug : null);
    setIndex(0);
    setShareStatus("idle");
  }

  function toggleLike(quoteId: string) {
    setLiked((previous) => {
      const updated = new Set(previous);
      if (updated.has(quoteId)) updated.delete(quoteId);
      else updated.add(quoteId);
      return updated;
    });
  }

  async function share(item: FeedItem) {
    const url = new URL(
      routes.chapterAtQuote(item.bookSlug, item.chapterNumber, item.quoteId),
      window.location.origin,
    ).toString();
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: item.bookTitle, text: item.text, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShareStatus("copied");
    } catch (error) {
      // Cerrar el diálogo de compartir no es un error.
      if (error instanceof DOMException && error.name === "AbortError") return;
      setShareStatus("error");
    }
  }

  return (
    <div
      className="relative mx-auto flex min-h-dvh max-w-[480px] flex-col overflow-hidden text-snow-soft transition-colors duration-400"
      style={{ backgroundColor: deepCoverColor(current.coverColor) }}
    >
      <header className="flex items-center justify-between px-3 py-4">
        <Link
          href={routes.gallery()}
          aria-label="Volver a la galería"
          className="flex size-11 items-center justify-center text-snow-soft"
        >
          <ChevronLeftIcon size={22} />
        </Link>
        <div
          role="group"
          aria-label="Qué Quotes ver"
          className="flex gap-5.5 text-[15px]"
        >
          {SCOPES.map(({ id, label }) => {
            const selected = id === scope;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={selected}
                onClick={() => selectScope(id)}
                className={cn(
                  "cursor-pointer border-0 border-b-2 bg-transparent pb-1",
                  selected
                    ? "border-snow-soft font-semibold text-snow-soft"
                    : "border-transparent text-zinc-300",
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
        <span className="w-11" aria-hidden="true" />
      </header>

      <main className="flex flex-1 flex-col">
        <div className="mt-[130px] mr-[88px] ml-6">
          <p className="mb-4 text-xs tracking-[0.1em] text-zinc-200 uppercase">
            Libro {current.bookNumberLabel} · {current.category} · Cap.{" "}
            {current.chapterNumber}
          </p>
          <blockquote className="font-serif text-[28px] leading-[1.3]">
            “{current.text}”
          </blockquote>
        </div>

        <div className="absolute top-[300px] right-2.5 flex flex-col items-center gap-3.5">
          <RailButton
            label="Me gusta"
            pressed={isLiked}
            onClick={() => toggleLike(current.quoteId)}
          >
            <HeartIcon
              filled={isLiked}
              className={isLiked ? "text-rose" : undefined}
            />
          </RailButton>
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
            {shareStatus === "copied" && "Enlace copiado"}
            {shareStatus === "error" &&
              "No se pudo compartir. Inténtalo de nuevo."}
          </p>
          <div>
            <p className="font-serif text-[22px]">{current.bookTitle}</p>
            <p className="mt-0.5 text-sm text-zinc-300">
              Capítulo {current.chapterNumber} · {current.chapterTitle}
            </p>
          </div>
          <Link
            href={routes.chapterAtQuote(
              current.bookSlug,
              current.chapterNumber,
              current.quoteId,
            )}
            className="flex h-[52px] items-center justify-center rounded-full bg-snow-soft text-[15px] font-semibold text-zinc-900 no-underline"
          >
            Leer este capítulo
          </Link>
          <div className="flex items-center justify-between">
            <span className="text-[13px] text-zinc-200">
              Fragmento {position} de {visible.length} · desliza para ver más
            </span>
            <button
              type="button"
              onClick={() => {
                setIndex(nextIndex(position - 1, visible.length));
                setShareStatus("idle");
              }}
              aria-label="Siguiente fragmento"
              className="flex size-11 cursor-pointer items-center justify-center rounded-full border border-white/40 bg-transparent text-snow-soft"
            >
              <ChevronDownIcon size={20} />
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

const railItemClass =
  "flex w-16 cursor-pointer flex-col items-center gap-1 border-0 bg-transparent text-[11px] font-medium text-snow-soft no-underline";

function RailIcon({ children }: { children: ReactNode }) {
  return (
    <span className="flex size-12 items-center justify-center rounded-full bg-black/30">
      {children}
    </span>
  );
}

function RailButton({
  label,
  pressed,
  onClick,
  children,
}: {
  label: string;
  pressed?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={railItemClass}
    >
      <RailIcon>{children}</RailIcon>
      {label}
    </button>
  );
}

function RailLink({
  label,
  href,
  children,
}: {
  label: string;
  href: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={railItemClass}>
      <RailIcon>{children}</RailIcon>
      {label}
    </Link>
  );
}
