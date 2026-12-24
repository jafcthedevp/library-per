import { LoadingShapes, Skeleton } from "@/components/ui/skeleton";

const CARDS = [1, 2, 3, 4] as const;

/** El feed mientras llega: las pestañas, el Quote y el que asoma a su derecha. */
export function QuoteFeedLoading() {
  return (
    <LoadingShapes className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col lg:min-h-0 lg:max-w-none">
      <div className="flex h-15 items-center justify-center gap-8 lg:h-[52px] lg:pb-2">
        <Skeleton className="h-5 w-16" />
        <Skeleton className="h-5 w-20" />
        <Skeleton className="h-5 w-20" />
      </div>
      <div className="flex flex-1 gap-4 px-6 pt-[70px] lg:mt-3 lg:h-[clamp(400px,calc(100dvh-270px),580px)] lg:flex-none lg:px-0 lg:pt-0">
        <Skeleton className="h-48 flex-1 lg:h-full lg:rounded-[40px]" />
        <Skeleton className="hidden w-30 rounded-[40px] lg:block" />
      </div>
      <div className="mt-3.5 hidden justify-center lg:flex">
        <Skeleton className="h-13 w-[480px] rounded-full" />
      </div>
    </LoadingShapes>
  );
}

/** Los Quotes de Siguiendo mientras llegan. */
export function QuoteCardsLoading() {
  return (
    <LoadingShapes className={quoteColumns}>
      {CARDS.map((card) => (
        <Skeleton key={card} className="h-80 rounded-[28px]" />
      ))}
    </LoadingShapes>
  );
}

/**
 * Tarjetas en dos columnas si caben. Mide el contenedor y no la ventana: con los
 * comentarios abiertos queda menos sitio.
 */
export const quoteColumns =
  "grid list-none grid-cols-1 items-start gap-4 p-0 @3xl:grid-cols-2";
