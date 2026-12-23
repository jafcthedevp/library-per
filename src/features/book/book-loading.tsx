import { LoadingShapes, Skeleton } from "@/components/ui/skeleton";

const ROWS = [1, 2, 3, 4, 5] as const;

/** La ficha mientras llega el libro: la cabecera, los capítulos y la comunidad. */
export function BookLoading() {
  return (
    <LoadingShapes>
      <Skeleton className="h-[clamp(440px,62vh,600px)] rounded-[40px]" />
      <div className={bookColumns}>
        <div>
          <Skeleton className="mb-3 h-[54px] w-48" />
          {ROWS.map((row) => (
            <div key={row} className="flex min-h-15 items-center">
              <Skeleton className="h-6 w-full" />
            </div>
          ))}
        </div>
        <Skeleton className="h-90 rounded-[28px]" />
      </div>
    </LoadingShapes>
  );
}

export function CommunityLoading() {
  return (
    <LoadingShapes>
      <Skeleton className="h-90 rounded-[28px]" />
    </LoadingShapes>
  );
}

/** Capítulos y comunidad: en columnas en escritorio, una tras otra en móvil. */
export const bookColumns =
  "mt-10 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_400px]";
