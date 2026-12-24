import type { ReactNode, RefObject } from "react";

import { ChevronLeftIcon, ChevronRightIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { BookArt } from "@/features/book-art/book-art";
import {
  feedArt,
  stageCards,
  type FeedTab,
  type StageCard,
  type StagePlace,
} from "@/features/quotes/quote-feed-model";

/** Ancho de cada tarjeta en escritorio; en móvil solo existe la actual. */
const placeClassNames: Record<StagePlace, string> = {
  before: "hidden opacity-0 lg:block lg:basis-0",
  previous: "hidden lg:mx-2 lg:block lg:basis-30",
  current: "flex flex-1 flex-col lg:mx-2 lg:basis-0",
  next: "hidden lg:mx-2 lg:block lg:basis-30",
  after: "hidden opacity-0 lg:block lg:basis-0",
};

const arrowClassName =
  "group/arrow flex size-11 cursor-pointer items-center justify-center rounded-full border border-white/40 bg-transparent text-snow aria-disabled:cursor-wait aria-disabled:opacity-70 lg:pointer-events-auto lg:absolute lg:inset-y-0 lg:h-full lg:w-30 lg:rounded-[40px] lg:border-0 lg:-outline-offset-6";

const arrowIconClassName =
  "flex items-center justify-center rounded-full transition-transform duration-150 lg:size-12 lg:bg-night/70 lg:group-hover/arrow:scale-110";

interface QuoteStageProps {
  tab: FeedTab;
  /** Con los comentarios abiertos, el panel ocupa el lugar del siguiente. */
  commentsOpen: boolean;
  position: string;
  labels: { previous: string; next: string };
  /** La página siguiente está en camino y no hay más Quotes cargados. */
  waitingForMore: boolean;
  previousRef: RefObject<HTMLButtonElement | null>;
  onPrevious: () => void;
  onNext: () => void;
  /** El Quote actual: va sobre la imagen de su libro. */
  children: ReactNode;
}

/**
 * El escenario del feed (spec 0010). En escritorio, el Quote actual se abre a color y los
 * vecinos asoman en gris a los lados; en móvil solo se ve el actual, sin imagen.
 *
 * Los botones están fuera de las tarjetas: al pasar de una a otra no desaparecen y el foco
 * se queda donde estaba.
 */
export function QuoteStage({
  tab,
  commentsOpen,
  position,
  labels,
  waitingForMore,
  previousRef,
  onPrevious,
  onNext,
  children,
}: QuoteStageProps) {
  const hasPrevious = tab.index > 0;
  const cards = stageCards(tab).filter(
    (card) => !commentsOpen || card.place !== "next",
  );
  const sides = (hasPrevious ? 1 : 0) + (commentsOpen ? 0 : 1);
  return (
    <div className="relative flex flex-1 flex-col lg:@container lg:block lg:flex-none">
      <div
        data-sides={sides}
        className="flex flex-1 flex-col lg:-mx-2 lg:min-h-(--stage) lg:flex-row lg:[--open:100cqw] lg:[--stage:clamp(400px,calc(100dvh-270px),580px)] lg:data-[sides=1]:[--open:calc(100cqw-8.5rem)] lg:data-[sides=2]:[--open:calc(100cqw-17rem)]"
      >
        {cards.map((card) => (
          <Card key={card.key} card={card}>
            {card.place === "current" ? children : null}
          </Card>
        ))}
      </div>

      <div className="flex items-center justify-between px-4 pt-3 lg:pointer-events-none lg:absolute lg:inset-0 lg:p-0">
        {hasPrevious ? (
          <button
            ref={previousRef}
            type="button"
            onClick={onPrevious}
            aria-label={labels.previous}
            className={cn(arrowClassName, "lg:left-0")}
          >
            <span className={arrowIconClassName}>
              <ChevronLeftIcon size={22} />
            </span>
          </button>
        ) : (
          <span aria-hidden="true" className="size-11 lg:hidden" />
        )}
        <span
          className={cn(
            "text-[13px] text-snow/85 lg:absolute lg:top-full lg:right-0 lg:mt-4 lg:flex lg:h-11 lg:items-center lg:text-fg-soft",
            commentsOpen && "lg:hidden",
          )}
        >
          {position}
        </span>
        <button
          type="button"
          onClick={onNext}
          aria-label={labels.next}
          // Sin `disabled`: al deshabilitarse perdería el foco mientras carga.
          aria-disabled={waitingForMore}
          className={cn(
            arrowClassName,
            "lg:right-0",
            commentsOpen && "lg:hidden",
          )}
        >
          <span className={arrowIconClassName}>
            <ChevronRightIcon size={22} />
          </span>
        </button>
      </div>
    </div>
  );
}

function Card({ card, children }: { card: StageCard; children: ReactNode }) {
  const active = card.place === "current";
  return (
    <div
      data-theme="dark"
      data-active={active}
      aria-hidden={active ? undefined : true}
      className={cn(
        "group/art relative overflow-hidden text-fg lg:min-w-0 lg:shrink-0 lg:rounded-[40px] lg:bg-surface",
        "lg:transition-[flex-grow,flex-basis,margin,opacity,box-shadow] lg:duration-800 lg:ease-stage",
        active
          ? "lg:grow lg:shadow-[0_26px_70px_-14px_var(--page-glow)]"
          : "lg:grow-0",
        placeClassNames[card.place],
      )}
    >
      {card.item !== null && (
        <div className="hidden lg:block">
          <BookArt source={feedArt(card.item)} />
          <div className="absolute inset-0 bg-linear-to-b from-black/50 to-black/70 opacity-0 transition-opacity duration-700 group-data-[active=true]/art:opacity-100" />
        </div>
      )}
      {children}
    </div>
  );
}
