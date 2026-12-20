import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRightIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import {
  PLACEHOLDER_CHAPTER,
  PLACEHOLDER_SEGMENT,
} from "@/lib/data/placeholder-params";
import { getStudioChapter } from "@/lib/data/studio";
import {
  blockText,
  isQuotable,
  estimateReadingMinutes,
  formatOrdinal,
  pluralize,
} from "@/lib/domain/books";
import { routes } from "@/lib/routes";
import { SITE_NAME } from "@/lib/site";
import { parseChapterParam } from "@/features/reader/reader-model";
import {
  chapterStatusLabel,
  defaultStudioChapter,
} from "@/features/studio/studio-model";

export const metadata: Metadata = {
  title: "Estudio de escritura",
  robots: { index: false, follow: false },
};

/**
 * Los borradores solo se leen con la sesión del autor, así que no se conocen en el
 * build: solo se declara el parámetro de relleno (responde 404). El resto se genera al
 * pedirlo, siempre con la sesión.
 */
export async function generateStaticParams() {
  return [{ slug: PLACEHOLDER_SEGMENT, capitulo: PLACEHOLDER_CHAPTER }];
}

const PENDING_TITLE = "Disponible pronto";

const assistantActions = [
  "Continuar la escena",
  "Ideas de giro",
  "Mejorar diálogo",
  "Ortografía y ritmo",
] as const;

const selectionActions = [
  "Reescribir",
  "Continuar desde aquí",
  "Más emotivo",
  "Convertir en Quote",
] as const;

/**
 * Estudio privado del autor. La edición, el guardado y el asistente Claude están
 * pendientes (docs/specs/0004-estudio-y-asistente.md); por ahora la pantalla muestra el
 * capítulo con la estructura de la maqueta y sus acciones deshabilitadas.
 */
export default async function StudioPage({
  params,
}: PageProps<"/estudio/[slug]/[capitulo]">) {
  const { slug, capitulo } = await params;
  const chapterNumber = parseChapterParam(capitulo);
  if (chapterNumber === null) notFound();
  const context = await getStudioChapter(slug, chapterNumber);
  if (!context) notFound();

  const { book, chapter, ownBooks } = context;
  const words = chapter.wordCount;
  const quoteCandidates = chapter.blocks.filter(isQuotable);

  return (
    <div className="min-h-screen bg-paper-studio font-sans text-ink">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-sand-line bg-white px-6 py-3">
        <div className="flex flex-wrap items-center gap-3.5">
          <span className="font-serif text-[22px] font-semibold">
            {SITE_NAME}{" "}
            <span className="font-sans text-[13px] font-medium text-ink-muted">
              Estudio
            </span>
          </span>
          <span className="text-sm text-ink-muted">
            {book.title} / Capítulo {chapter.number}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-[13px] text-moss">
            {chapterStatusLabel[chapter.status]}
          </span>
          {chapter.status === "publicado" && (
            <Link
              href={routes.chapter(book.slug, chapter.number)}
              className="flex min-h-11 items-center rounded-[10px] border border-sand-border px-4 text-sm text-ink no-underline"
            >
              Vista previa
            </Link>
          )}
          <button
            type="button"
            disabled
            title={PENDING_TITLE}
            className="min-h-11 cursor-not-allowed rounded-[10px] border-0 bg-ink px-[18px] text-sm font-semibold text-white"
          >
            Publicar capítulo
          </button>
        </div>
      </header>

      <div className="flex flex-wrap gap-5 px-6 pt-5 pb-12">
        <aside
          aria-label="Libros y capítulos"
          className="flex max-w-[260px] flex-[1_1_220px] flex-col gap-6"
        >
          <nav aria-labelledby="estudio-libros">
            <h2
              id="estudio-libros"
              className="mb-2 text-xs font-normal tracking-[0.08em] text-ink-muted uppercase"
            >
              Mis libros
            </h2>
            <ul className="list-none p-0">
              {ownBooks.map((ownBook) => {
                const isCurrent = ownBook.slug === book.slug;
                const opening = defaultStudioChapter(ownBook);
                const label = `Libro ${formatOrdinal(ownBook.number)} · ${ownBook.category}`;
                return (
                  <li key={ownBook.slug}>
                    {opening ? (
                      <Link
                        href={routes.studioChapter(
                          ownBook.slug,
                          opening.number,
                        )}
                        aria-current={isCurrent ? "page" : undefined}
                        className={cn(
                          "block rounded-[10px] px-3 py-2.5 text-sm text-ink no-underline",
                          isCurrent &&
                            "border border-sand-line bg-white font-semibold",
                        )}
                      >
                        {label}
                      </Link>
                    ) : (
                      <p className="px-3 py-2.5 text-sm text-ink">
                        {label}{" "}
                        <span className="text-ink-muted">· Sin capítulos</span>
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
            <PendingDashedButton>+ Nuevo libro</PendingDashedButton>
          </nav>
          <nav aria-labelledby="estudio-capitulos">
            <h2
              id="estudio-capitulos"
              className="mb-2 text-xs font-normal tracking-[0.08em] text-ink-muted uppercase"
            >
              Capítulos
            </h2>
            <ul className="list-none p-0">
              {book.chapters.map((item) => {
                const isCurrent = item.number === chapter.number;
                const published = item.status === "publicado";
                return (
                  <li key={item.number}>
                    <Link
                      href={routes.studioChapter(book.slug, item.number)}
                      aria-current={isCurrent ? "page" : undefined}
                      className={cn(
                        "flex min-h-10 items-center justify-between rounded-[10px] px-3 text-sm text-ink no-underline",
                        isCurrent && "bg-white",
                      )}
                    >
                      <span>Cap. {item.number}</span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                          published
                            ? "bg-moss-wash text-moss-ink"
                            : "bg-amber-wash text-amber-ink",
                        )}
                      >
                        {chapterStatusLabel[item.status]}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <PendingDashedButton>+ Nuevo capítulo</PendingDashedButton>
          </nav>
        </aside>

        <main className="flex min-w-0 flex-[999_1_560px] flex-col rounded-2xl border border-sand-line bg-white">
          <div
            role="toolbar"
            aria-label="Formato"
            className="flex flex-wrap gap-1 border-b border-sand-subtle px-3 py-2"
          >
            <ToolbarButton label="Negrita" className="w-10 font-bold">
              B
            </ToolbarButton>
            <ToolbarButton label="Cursiva" className="w-10 font-serif italic">
              I
            </ToolbarButton>
            <ToolbarButton className="px-3">Diálogo</ToolbarButton>
            <ToolbarButton className="px-3">Separador de escena</ToolbarButton>
          </div>
          <div className="mx-auto box-border w-full max-w-[760px] flex-1 px-6 py-10 sm:px-14">
            <p className="mb-1.5 text-[13px] text-ink-muted">
              Capítulo {chapter.number}
            </p>
            <h1 className="mb-7 font-serif text-[38px] leading-[1.15] font-normal">
              {chapter.title}
            </h1>
            <div
              role="toolbar"
              aria-label="Claude sobre la selección"
              className="mb-3 flex w-fit flex-wrap gap-0.5 rounded-xl bg-ink p-1"
            >
              {selectionActions.map((action) => (
                <button
                  key={action}
                  type="button"
                  disabled
                  title={PENDING_TITLE}
                  className="cursor-not-allowed rounded-lg border-0 bg-transparent px-3 py-2 text-[13px] text-white"
                >
                  {action}
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-5 font-serif text-[19px] leading-[1.7]">
              {chapter.blocks.map((block, index) =>
                block.kind === "scene-break" ? (
                  <hr
                    key={index}
                    className="mx-auto my-2 w-16 border-0 border-t border-current opacity-40"
                  />
                ) : block.kind === "heading" ? (
                  <h2 key={index} className="text-center font-semibold">
                    {block.text}
                  </h2>
                ) : (
                  <p key={index} className="whitespace-pre-line">
                    {blockText(block)}
                  </p>
                ),
              )}
            </div>
          </div>
          <p className="border-t border-sand-subtle px-6 py-3 text-[13px] text-ink-muted">
            {pluralize(words, "palabra", "palabras")} ·{" "}
            {estimateReadingMinutes(words)} min de lectura
          </p>
        </main>

        <aside
          aria-label="Asistente Claude"
          className="flex max-w-[360px] flex-[1_1_300px] flex-col gap-4"
        >
          <section className="flex flex-col gap-3 rounded-2xl border border-sand-line bg-white p-4">
            <h2 className="text-[15px] font-semibold">Asistente Claude</h2>
            <div className="grid grid-cols-2 gap-2">
              {assistantActions.map((action) => (
                <button
                  key={action}
                  type="button"
                  disabled
                  title={PENDING_TITLE}
                  className="min-h-11 cursor-not-allowed rounded-[10px] border border-sand-line bg-paper p-2 text-[13px] text-ink"
                >
                  {action}
                </button>
              ))}
            </div>
            <div className="rounded-xl bg-clay-wash p-3.5">
              <p className="mb-1.5 text-xs font-semibold text-clay-ink">
                Propuesta de Claude
              </p>
              <p className="font-serif text-base leading-normal">
                [Texto sugerido por Claude para continuar o mejorar la escena]
              </p>
            </div>
            <label
              htmlFor="pedido-claude"
              className="text-[13px] text-ink-muted"
            >
              Pídele algo sobre este capítulo
            </label>
            <div className="flex gap-2">
              <input
                id="pedido-claude"
                type="text"
                disabled
                placeholder="Ej.: dale más tensión al final"
                className="h-11 min-w-0 flex-1 rounded-[10px] border border-sand-border px-3 text-sm placeholder:text-ink-muted"
              />
              <button
                type="button"
                disabled
                title={PENDING_TITLE}
                aria-label="Enviar a Claude"
                className="flex size-11 cursor-not-allowed items-center justify-center rounded-[10px] border-0 bg-ink text-white"
              >
                <ArrowRightIcon />
              </button>
            </div>
          </section>

          <section className="flex flex-col gap-2.5 rounded-2xl border border-sand-line bg-white p-4">
            <h2 className="text-[15px] font-semibold">
              Fragmentos para Quotes
            </h2>
            <p className="text-[13px] leading-[1.45] text-ink-muted">
              Elige los pasajes de este capítulo que se volverán Quotes. Las
              sugerencias de Claude llegarán con el asistente.
            </p>
            <ul className="flex list-none flex-col gap-2.5 p-0">
              {quoteCandidates.map((block, index) => (
                <li key={index}>
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-[10px] border border-sand-subtle px-3 py-2.5">
                    <input
                      type="checkbox"
                      defaultChecked={block.kind === "quote"}
                      className="mt-0.5 size-5 flex-none accent-crimson"
                    />
                    <span className="font-serif text-[15px] leading-[1.4]">
                      “{blockText(block)}”
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <button
              type="button"
              disabled
              title={PENDING_TITLE}
              className="min-h-11 cursor-not-allowed rounded-[10px] border-0 bg-crimson text-sm font-semibold text-white"
            >
              Crear Quotes seleccionados
            </button>
          </section>
        </aside>
      </div>
    </div>
  );
}

function PendingDashedButton({ children }: { children: string }) {
  return (
    <button
      type="button"
      disabled
      title={PENDING_TITLE}
      className="mt-1.5 min-h-11 w-full cursor-not-allowed rounded-[10px] border border-dashed border-stone-400 bg-transparent text-sm font-medium text-ink"
    >
      {children}
    </button>
  );
}

function ToolbarButton({
  label,
  className,
  children,
}: {
  label?: string;
  className: string;
  children: string;
}) {
  return (
    <button
      type="button"
      disabled
      title={PENDING_TITLE}
      aria-label={label}
      className={cn(
        "h-10 cursor-not-allowed rounded-lg border-0 bg-transparent text-sm text-ink",
        className,
      )}
    >
      {children}
    </button>
  );
}
