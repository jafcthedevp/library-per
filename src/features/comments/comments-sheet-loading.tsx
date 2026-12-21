import { LoadingText } from "@/components/ui/loading-text";

/** La hoja de comentarios mientras llegan: el mismo hueco que `CommentsSheet`. */
export function CommentsSheetLoading() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col pt-[180px]">
      <section
        aria-labelledby="comentarios-cargando"
        className="flex min-h-[650px] flex-1 flex-col gap-4 rounded-t-[22px] bg-stone-50 px-4 pt-7 text-zinc-900"
      >
        <h1 id="comentarios-cargando" className="text-[17px] font-semibold">
          Comentarios
        </h1>
        <LoadingText className="text-stone-600" />
      </section>
    </div>
  );
}
