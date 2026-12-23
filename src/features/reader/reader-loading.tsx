import { LoadingShapes, Skeleton } from "@/components/ui/skeleton";
import { ScrollToHashAfterLoading } from "@/features/reader/scroll-to-hash-after-loading";

const LINE_WIDTHS = ["w-full", "w-11/12", "w-full", "w-4/5"] as const;

/** El lector mientras llega el capítulo: la barra superior, el título y unas líneas. */
export function ReaderLoading() {
  return (
    <div className="reader-zone min-h-screen bg-canvas font-sans text-fg">
      <LoadingShapes>
        <div className="flex min-h-[61px] items-center justify-between border-b border-line px-6 py-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-11 w-28" />
        </div>
        <div className="mx-auto flex max-w-[680px] flex-col gap-4 px-4 pt-10 sm:px-6">
          <Skeleton className="mb-4 h-11 w-3/5" />
          {LINE_WIDTHS.map((width, index) => (
            <Skeleton key={index} className={`h-5 ${width}`} />
          ))}
        </div>
      </LoadingShapes>
      <ScrollToHashAfterLoading />
    </div>
  );
}
