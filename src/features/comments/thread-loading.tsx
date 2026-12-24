import { LoadingShapes, Skeleton } from "@/components/ui/skeleton";

/** Un hilo mientras llega: su tema, quién lo abrió, el mensaje y las respuestas. */
export function ThreadLoading() {
  return (
    <LoadingShapes>
      <Skeleton className="h-9 w-4/5" />
      <div className="mt-4 flex items-center gap-3">
        <Skeleton className="size-11 rounded-full" />
        <Skeleton className="h-4 w-40" />
      </div>
      <Skeleton className="mt-4 h-16 w-full" />
      <Skeleton className="mt-10 h-40 w-full" />
    </LoadingShapes>
  );
}
