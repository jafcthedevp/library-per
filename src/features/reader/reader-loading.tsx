import { LoadingText } from "@/components/ui/loading-text";
import { ScrollToHashAfterLoading } from "@/features/reader/scroll-to-hash-after-loading";

/** El lector mientras llega el capítulo: el mismo fondo y la barra superior vacía. */
export function ReaderLoading() {
  return (
    <div className="reader-theme min-h-screen bg-reader-bg font-sans text-reader-fg">
      <div className="flex min-h-[74px] items-center justify-center border-b border-reader-line px-6 py-3.5">
        <LoadingText className="text-reader-muted" />
      </div>
      <ScrollToHashAfterLoading />
    </div>
  );
}
