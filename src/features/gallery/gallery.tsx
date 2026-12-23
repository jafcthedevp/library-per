"use client";

import {
  startTransition,
  useCallback,
  useEffect,
  useRef,
  useState,
  ViewTransition,
  type PointerEvent,
  type ReactNode,
} from "react";

import { buttonClassName } from "@/components/ui/button-styles";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/ui/icons";
import { Link } from "@/components/ui/link";
import { cn } from "@/lib/cn";
import type { ShelfId } from "@/lib/domain/types";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { fillText } from "@/lib/i18n/format";
import { routes } from "@/lib/routes";
import { BookArt } from "@/features/book-art/book-art";
import { bookArtTransition } from "@/features/book-art/book-art-transition";
import {
  FEW_CARDS,
  SHELVES,
  clampActiveIndex,
  filterCards,
  filtersFor,
  nearestIndex,
  type GalleryCard,
  type GalleryFilter,
} from "@/features/gallery/gallery-model";

interface GalleryProps {
  shelves: Readonly<Record<ShelfId, readonly GalleryCard[]>>;
  texts: Dictionary["gallery"];
  categories: Dictionary["categories"];
}

/** Desde este ancho las tarjetas son un acordeón; por debajo, un carrusel (`lg`). */
const ACCORDION_QUERY = "(min-width: 64rem)";
/** Lo que se espera a que el carrusel se detenga para abrir la tarjeta centrada. */
const SETTLE_MS = 100;

const arrowClassName =
  "grid size-11 cursor-pointer place-items-center rounded-full border border-control text-fg aria-disabled:cursor-default aria-disabled:opacity-50";

/** Los centros de las tarjetas, medidos en el contenido de la fila. */
function cardCenters(row: HTMLElement): number[] {
  return [...row.children].map((card) =>
    card instanceof HTMLElement ? card.offsetLeft + card.offsetWidth / 2 : 0,
  );
}

export function Gallery({ shelves, texts, categories }: GalleryProps) {
  const [shelf, setShelf] = useState<ShelfId>("mine");
  const [filter, setFilter] = useState<GalleryFilter>("all");
  const [activeIndex, setActiveIndex] = useState(0);
  const [pendingFocusSlug, setPendingFocusSlug] = useState<string | null>(null);
  const clearPendingFocus = useCallback(() => setPendingFocusSlug(null), []);
  const rowRef = useRef<HTMLUListElement>(null);
  const settleTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(settleTimer.current), []);

  const cards = filterCards(shelves[shelf], filter);
  const active = clampActiveIndex(activeIndex, cards.length);

  /** Cambiar de estante o de filtro funde la fila: mismo sitio, otros libros. */
  function show(nextShelf: ShelfId, nextFilter: GalleryFilter) {
    if (rowRef.current) rowRef.current.scrollLeft = 0;
    startTransition(() => {
      setShelf(nextShelf);
      setFilter(nextFilter);
      setActiveIndex(0);
    });
  }

  function openCard(index: number) {
    setActiveIndex(index);
    const row = rowRef.current;
    const center = row ? cardCenters(row)[index] : undefined;
    if (row && center !== undefined) {
      row.scrollLeft = center - row.clientWidth / 2;
    }
  }

  function openCenteredCard() {
    clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => {
      const row = rowRef.current;
      if (!row || window.matchMedia(ACCORDION_QUERY).matches) return;
      setActiveIndex(
        nearestIndex(cardCenters(row), row.scrollLeft + row.clientWidth / 2),
      );
    }, SETTLE_MS);
  }

  return (
    <>
      <h1 className="sr-only">{texts.title}</h1>
      <div className="mx-auto flex w-full max-w-[1320px] flex-wrap justify-between gap-x-7 px-4 pb-3 xl:px-8">
        <div
          role="group"
          aria-label={texts.shelves}
          className="flex flex-wrap gap-x-6"
        >
          {SHELVES.map((id) => (
            <Tab
              key={id}
              label={texts[id]}
              selected={id === shelf}
              onSelect={() => show(id, "all")}
            />
          ))}
        </div>
        <div
          role="group"
          aria-label={texts.filter}
          className="flex flex-wrap gap-x-6"
        >
          {filtersFor(shelf).map((option) => (
            <Tab
              key={option}
              label={option === "all" ? texts.all : categories[option]}
              selected={option === filter}
              onSelect={() => show(shelf, option)}
            />
          ))}
        </div>
      </div>

      <section aria-label={texts.title} className="pb-6">
        <ViewTransition update="swap" default="none">
          {cards.length === 0 ? (
            <p className="mx-auto w-full max-w-[1320px] px-4 py-16 text-fg-muted xl:px-8">
              {shelves[shelf].length === 0
                ? texts.emptyShelf
                : texts.emptyFilter}
            </p>
          ) : (
            <CardCursor>
              <ul
                ref={rowRef}
                onScroll={openCenteredCard}
                className={cn(
                  "relative flex [scrollbar-width:none] list-none gap-4 overflow-x-auto [--card:min(78vw,420px)] motion-safe:scroll-smooth",
                  // El halo de la tarjeta abierta necesita sitio dentro de la fila (0,75 y 5 rem).
                  "-mt-3 -mb-20 h-[calc(clamp(400px,calc(100dvh-17rem),600px)+5.75rem)] pt-3 pb-20",
                  "snap-x snap-mandatory px-[calc((100%-var(--card))/2)]",
                  "lg:-mb-16 lg:h-[calc(clamp(400px,calc(100dvh-13rem),600px)+5.75rem)] lg:snap-none lg:px-4 xl:px-[max(2rem,calc((100%-1256px)/2))]",
                  cards.length <= FEW_CARDS && "lg:justify-center",
                )}
              >
                {cards.map((card, index) => (
                  <BookCard
                    key={card.slug}
                    card={card}
                    texts={texts}
                    active={index === active}
                    few={cards.length <= FEW_CARDS}
                    focusOnActive={card.slug === pendingFocusSlug}
                    onHover={() => setActiveIndex(index)}
                    onSelect={() => {
                      openCard(index);
                      setPendingFocusSlug(card.slug);
                    }}
                    onFocused={clearPendingFocus}
                  />
                ))}
              </ul>
            </CardCursor>
          )}
        </ViewTransition>

        {cards.length > 1 && (
          <div className="relative mt-4 flex justify-center gap-3 lg:hidden">
            <button
              type="button"
              aria-label={texts.previous}
              aria-disabled={active === 0}
              onClick={() => openCard(Math.max(active - 1, 0))}
              className={arrowClassName}
            >
              <ChevronLeftIcon />
            </button>
            <button
              type="button"
              aria-label={texts.next}
              aria-disabled={active === cards.length - 1}
              onClick={() => openCard(Math.min(active + 1, cards.length - 1))}
              className={arrowClassName}
            >
              <ChevronRightIcon />
            </button>
          </div>
        )}

        {shelf === "classics" && (
          <p className="mx-auto mt-5 w-full max-w-[1320px] px-4 text-[13px] text-fg-muted lg:text-center xl:px-8">
            {texts.classicsNote}
          </p>
        )}
      </section>
    </>
  );
}

function Tab({
  label,
  selected,
  onSelect,
}: {
  label: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        "relative min-h-11 cursor-pointer font-display text-xl transition-colors duration-200 hover:text-fg",
        "after:absolute after:inset-x-0 after:bottom-2 after:h-px after:origin-left after:bg-current after:transition-transform after:duration-400 after:ease-stage",
        selected ? "text-fg" : "text-fg-soft after:scale-x-0",
      )}
    >
      {label}
    </button>
  );
}

/**
 * El punto blanco que sustituye al cursor sobre las tarjetas, solo con ratón y no sobre
 * sus botones. Se mueve sin pasar por React: son muchos avisos por segundo.
 */
function CardCursor({ children }: { children: ReactNode }) {
  const areaRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLSpanElement>(null);

  function follow(event: PointerEvent) {
    const { target } = event;
    const onCard =
      event.pointerType === "mouse" &&
      target instanceof Element &&
      target.closest("[data-card]") !== null &&
      target.closest("[data-card-action]") === null;
    areaRef.current?.setAttribute("data-cursor", onCard ? "dot" : "normal");
    if (dotRef.current) {
      dotRef.current.style.translate = `${event.clientX - 12}px ${event.clientY - 12}px`;
    }
  }

  return (
    <div
      ref={areaRef}
      onPointerMove={follow}
      onPointerLeave={() =>
        areaRef.current?.setAttribute("data-cursor", "normal")
      }
      className="group/cursor motion-safe:data-[cursor=dot]:[&_*]:cursor-none"
    >
      {children}
      <span
        ref={dotRef}
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-40 size-6 rounded-full bg-snow opacity-0 shadow-[0_0_22px_var(--glow)] transition-opacity duration-200 group-data-[cursor=dot]/cursor:opacity-90 motion-reduce:hidden"
      />
    </div>
  );
}

interface BookCardProps {
  card: GalleryCard;
  texts: Dictionary["gallery"];
  active: boolean;
  few: boolean;
  /** Al activar con el botón (teclado o clic), el foco pasa a "Ver libro". */
  focusOnActive: boolean;
  onHover: () => void;
  onSelect: () => void;
  onFocused: () => void;
}

function BookCard({
  card,
  texts,
  active,
  few,
  focusOnActive,
  onHover,
  onSelect,
  onFocused,
}: BookCardProps) {
  const openLinkRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (active && focusOnActive) {
      openLinkRef.current?.focus({ preventScroll: true });
      onFocused();
    }
  }, [active, focusOnActive, onFocused]);

  return (
    <li
      data-card
      data-theme="dark"
      data-active={active}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") onHover();
      }}
      className={cn(
        "group/art relative shrink-0 basis-(--card) snap-center overflow-hidden rounded-[40px] bg-night text-fg [contain:layout_paint]",
        "transition-[flex-grow,flex-basis,box-shadow] duration-800 ease-stage",
        active && "shadow-[0_26px_70px_-14px_var(--page-glow)]",
        few && "lg:min-w-45 lg:shrink",
        few && (active ? "lg:basis-140" : "lg:basis-45"),
        !few && "lg:basis-0",
        !few &&
          (active
            ? "lg:min-w-[388px] lg:grow-2 xl:min-w-[476px]"
            : "lg:min-w-45 lg:grow-[0.8]"),
      )}
    >
      <ViewTransition
        name={bookArtTransition(card.slug)}
        share="book-art"
        default="none"
      >
        <BookArt source={card.art} />
      </ViewTransition>

      {active ? (
        // Pulsar en cualquier parte también abre el libro; el enlace de verdad es el botón.
        <Link
          href={routes.book(card.slug)}
          prefetch
          tabIndex={-1}
          aria-hidden="true"
          className="absolute inset-0"
        />
      ) : (
        <button
          type="button"
          onClick={onSelect}
          aria-label={fillText(texts.show, { title: card.title })}
          className="absolute inset-0 cursor-pointer rounded-[40px] -outline-offset-6"
        />
      )}

      <div
        inert={!active}
        aria-hidden={!active}
        className={cn(
          "pointer-events-none absolute bottom-4 left-4 w-[calc(var(--card)-2rem)] rounded-[24px] border border-white/20 bg-night/70 px-6 py-5.5 backdrop-blur-[20px]",
          "lg:bottom-7 lg:left-7 lg:w-[332px] xl:w-105",
          active
            ? "transition-[translate,opacity] delay-120 duration-700 ease-stage book-panel"
            : "translate-y-8 opacity-0 transition-[translate,opacity] duration-450 ease-stage",
        )}
      >
        <h2
          lang="es"
          className="font-display text-[34px] leading-[1.05] text-balance xl:text-[40px]"
        >
          {card.title}
        </h2>
        <p className="mt-2 mb-4.5 text-sm text-fg-soft">{card.meta}</p>
        <Link
          ref={openLinkRef}
          data-card-action
          href={routes.book(card.slug)}
          prefetch
          className={cn(buttonClassName("primary"), "pointer-events-auto")}
        >
          {texts.open}
        </Link>
      </div>
    </li>
  );
}
