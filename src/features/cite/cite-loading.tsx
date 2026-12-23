import { LoadingShapes, Skeleton } from "@/components/ui/skeleton";

/** Citar mientras llega el capítulo: la tarjeta, los colores, el comentario y el botón. */
export function CiteLoading() {
  return (
    <LoadingShapes className="grid items-start gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,1fr)_400px]">
      <Skeleton className="h-[clamp(320px,56vh,540px)] rounded-[40px]" />
      <div className="flex flex-col gap-7">
        <Skeleton className="h-24 w-56" />
        <Skeleton className="h-40 rounded-xl" />
        <Skeleton className="h-13 rounded-full" />
      </div>
    </LoadingShapes>
  );
}
