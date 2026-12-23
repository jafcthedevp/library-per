"use client";

import { Link } from "@/components/ui/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { PlayIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import type { ShelfId } from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import {
  ALL_FILTER,
  SHELVES,
  clampActiveIndex,
  emptyGalleryMessage,
  filterCards,
  filtersFor,
  type GalleryCard,
  type GalleryFilter,
} from "@/features/gallery/gallery-model";

interface GalleryProps {
  shelves: Readonly<Record<ShelfId, readonly GalleryCard[]>>;
}

const shelfIntro: Record<
  ShelfId,
  { eyebrow: string; eyebrowClass: string; title: string; text: string }
> = {
  mine: {
    eyebrow: "Biblioteca personal",
    eyebrowClass: "text-rose",
    title: "Romance, anécdotas e historias",
    text: "Haz clic en “Ver libro” para verlo de cerca con sus comentarios y reacciones, o en “Ver Quotes” para descubrirlo en fragmentos.",
  },
  classics: {
    eyebrow: "Dominio público",
    eyebrowClass: "text-gold",
    title: "Clásicos peruanos",
    text: "Obras de grandes autores peruanos, libres para leer, con el mismo lector, Quotes y comentarios.",
  },
};

export function Gallery({ shelves }: GalleryProps) {
  const [shelf, setShelf] = useState<ShelfId>("mine");
  const [filter, setFilter] = useState<GalleryFilter>(ALL_FILTER);
  const [activeIndex, setActiveIndex] = useState(0);
  const [pendingFocusSlug, setPendingFocusSlug] = useState<string | null>(null);
  const clearPendingFocus = useCallback(() => setPendingFocusSlug(null), []);

  const cards = filterCards(shelves[shelf], filter);
  const active = clampActiveIndex(activeIndex, cards.length);
  const intro = shelfIntro[shelf];

  function selectShelf(id: ShelfId) {
    setShelf(id);
    setFilter(ALL_FILTER);
    setActiveIndex(0);
  }

  function selectFilter(next: GalleryFilter) {
    setFilter(next);
    setActiveIndex(0);
  }

  return (
    <>
      <div className="mx-auto w-full max-w-7xl px-8 pt-4">
        <div
          role="group"
          aria-label="Estantes"
          className="flex gap-8 border-b border-zinc-800"
        >
          {SHELVES.map(({ id, label }) => {
            const selected = id === shelf;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={selected}
                onClick={() => selectShelf(id)}
                className={cn(
                  "-mb-px min-h-12 cursor-pointer border-0 border-b-2 bg-transparent px-0.5 text-base font-semibold",
                  selected
                    ? "border-snow text-snow"
                    : "border-transparent text-zinc-400 hover:text-zinc-200",
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <section className="mx-auto flex w-full max-w-7xl flex-wrap items-end justify-between gap-6 px-8 pt-8 pb-6">
        <div className="max-w-[680px]">
          <p
            className={cn(
              "mb-3 text-[13px] tracking-[0.12em] uppercase",
              intro.eyebrowClass,
            )}
          >
            {intro.eyebrow}
          </p>
          <h1 className="font-serif text-[40px] leading-[1.05] font-normal text-snow sm:text-[56px]">
            {intro.title}
          </h1>
          <p className="mt-4 text-[17px] leading-normal text-zinc-400">
            {intro.text}
          </p>
        </div>
        <div role="group" aria-label="Filtrar" className="flex flex-wrap gap-2">
          {filtersFor(shelf).map((option) => {
            const selected = option === filter;
            return (
              <button
                key={option}
                type="button"
                aria-pressed={selected}
                onClick={() => selectFilter(option)}
                className={cn(
                  "min-h-11 cursor-pointer rounded-full border border-zinc-700 px-[18px] text-sm font-medium",
                  selected
                    ? "bg-snow text-night"
                    : "bg-transparent text-zinc-300",
                )}
              >
                {option}
              </button>
            );
          })}
        </div>
      </section>

      <section
        id="libros"
        aria-label="Libros"
        className="mx-auto w-full max-w-7xl px-8 pt-4 pb-14"
      >
        {cards.length === 0 ? (
          <p className="text-zinc-400">
            {emptyGalleryMessage(shelves[shelf].length)}
          </p>
        ) : (
          <ul className="flex h-[560px] list-none gap-3 overflow-x-auto p-0">
            {cards.map((card, index) => (
              <BookCard
                key={card.slug}
                card={card}
                active={index === active}
                focusOnActive={card.slug === pendingFocusSlug}
                onHover={() => setActiveIndex(index)}
                onSelect={() => {
                  setActiveIndex(index);
                  setPendingFocusSlug(card.slug);
                }}
                onFocused={clearPendingFocus}
              />
            ))}
          </ul>
        )}
        {shelf === "classics" && (
          <p className="mt-4 text-[13px] leading-normal text-zinc-400">
            Textos originales de autores fallecidos hace más de 70 años, con el
            crédito completo de cada autor.
          </p>
        )}
      </section>
    </>
  );
}

interface BookCardProps {
  card: GalleryCard;
  active: boolean;
  /** Al activar con el botón (teclado o clic), el foco pasa a "Ver libro". */
  focusOnActive: boolean;
  onHover: () => void;
  onSelect: () => void;
  onFocused: () => void;
}

function BookCard({
  card,
  active,
  focusOnActive,
  onHover,
  onSelect,
  onFocused,
}: BookCardProps) {
  const primaryLinkRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (active && focusOnActive) {
      primaryLinkRef.current?.focus();
      onFocused();
    }
  }, [active, focusOnActive, onFocused]);

  return (
    <li
      onMouseEnter={onHover}
      style={{ backgroundColor: card.coverColor }}
      className={cn(
        "relative overflow-hidden rounded-[20px] transition-[flex-grow,filter] duration-500 ease-out",
        active
          ? "min-w-[300px] grow-4 basis-0 grayscale-0"
          : "min-w-[110px] grow basis-0 grayscale",
      )}
    >
      <span
        aria-hidden="true"
        className="absolute top-[18px] left-[22px] font-serif text-[56px] leading-none text-white/40"
      >
        {card.numberLabel}
      </span>

      {active ? (
        <>
          <span className="absolute top-5 right-5 flex items-center gap-1.5 rounded-full bg-night/50 px-3 py-1.5 text-xs text-snow">
            <PlayIcon />
            {card.badge}
          </span>
          <div className="absolute inset-x-4 bottom-4 flex flex-col gap-2.5 rounded-[14px] border border-white/20 bg-night/50 p-[22px] backdrop-blur-[14px]">
            <p className="text-xs tracking-[0.1em] text-zinc-200 uppercase">
              {card.eyebrow}
            </p>
            <h2 className="font-serif text-[34px] leading-[1.1] font-normal text-snow">
              {card.title}
            </h2>
            <p className="text-[15px] leading-[1.45] text-zinc-200">
              {card.line}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-2.5">
              <Link
                ref={primaryLinkRef}
                href={routes.book(card.slug)}
                className="rounded-full bg-snow px-5 py-[13px] text-sm font-semibold text-night no-underline"
              >
                Ver libro
              </Link>
              <Link
                href={routes.quotes()}
                className="rounded-full border border-white/45 px-5 py-3 text-sm text-snow no-underline"
              >
                Ver Quotes
              </Link>
            </div>
          </div>
        </>
      ) : (
        <button
          type="button"
          onClick={onSelect}
          aria-label={`Mostrar ${card.title} (${card.sideLabel})`}
          className="absolute inset-0 flex cursor-pointer items-end justify-center border-0 bg-transparent pb-7"
        >
          <span className="rotate-180 font-serif text-[22px] text-snow [writing-mode:vertical-rl]">
            {card.sideLabel}
          </span>
        </button>
      )}
    </li>
  );
}
