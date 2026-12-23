import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { cn } from "@/lib/cn";
import { getPublishedChapter } from "@/lib/data/catalog";
import { publishedChapterParams } from "@/lib/data/static-params";
import { readingProgressPercent } from "@/lib/domain/books";
import { routes } from "@/lib/routes";
import { ReactionButtons } from "@/features/book/reaction-buttons";
import { reactionsFor } from "@/features/book/reaction-props";
import { ChapterContent } from "@/features/reader/chapter-content";
import { ReaderLoading } from "@/features/reader/reader-loading";
import {
  adjacentChapters,
  chapterNavItems,
  parseChapterParam,
} from "@/features/reader/reader-model";
import { ReaderShell } from "@/features/reader/reader-shell";
import { SelectableChapterText } from "@/features/reader/selection-toolbar";

type ReaderPageProps = PageProps<"/[lang]/libros/[slug]/leer/[capitulo]">;

export const generateStaticParams = publishedChapterParams;

async function loadChapter(params: ReaderPageProps["params"]) {
  const { slug, capitulo } = await params;
  const chapterNumber = parseChapterParam(capitulo);
  if (chapterNumber === null) return null;
  return getPublishedChapter(slug, chapterNumber);
}

export async function generateMetadata({
  params,
}: ReaderPageProps): Promise<Metadata> {
  const context = await loadChapter(params);
  if (!context) return {};
  return {
    title: `Capítulo ${context.chapter.number} · ${context.book.title}`,
  };
}

const markSymbol = { read: "✓", current: "●", pending: "" } as const;

export default function ReaderPage({ params }: ReaderPageProps) {
  return (
    <Suspense fallback={<ReaderLoading />}>
      <Reader params={params} />
    </Suspense>
  );
}

async function Reader({ params }: Pick<ReaderPageProps, "params">) {
  const context = await loadChapter(params);
  if (!context) notFound();

  const { book, chapter, chapters, position, quotes } = context;
  const { previous, next } = adjacentChapters(chapters, chapter.number);

  return (
    <ReaderShell
      backHref={routes.book(book.slug)}
      bookTitle={book.title}
      position={position}
      totalChapters={chapters.length}
      progressPercent={readingProgressPercent(position, chapters.length)}
    >
      <div className="mx-auto flex max-w-[1200px] flex-wrap gap-10 px-6 pt-10 pb-16">
        <nav
          aria-label="Índice de capítulos"
          className="max-w-[260px] flex-[1_1_220px]"
        >
          <p className="mb-3 text-xs tracking-[0.1em] text-reader-muted uppercase">
            Índice
          </p>
          <ol className="list-none p-0">
            {chapterNavItems(chapters, chapter.number).map((item) => (
              <li key={item.number}>
                <Link
                  href={routes.chapter(book.slug, item.number)}
                  aria-current={item.mark === "current" ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 items-center gap-2.5 rounded-[10px] px-3 text-sm text-inherit no-underline",
                    item.mark === "current" &&
                      "bg-reader-current font-semibold",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "w-[18px]",
                      item.mark === "current"
                        ? "text-crimson"
                        : "text-reader-muted",
                    )}
                  >
                    {markSymbol[item.mark]}
                  </span>
                  Cap. {item.number} · {item.title}
                  {item.mark === "read" && (
                    <span className="sr-only">(leído)</span>
                  )}
                </Link>
              </li>
            ))}
          </ol>
        </nav>

        <article className="max-w-[680px] min-w-0 flex-[999_1_560px]">
          <p className="mb-2 text-[13px] tracking-[0.1em] text-crimson uppercase">
            Capítulo {chapter.number}
          </p>
          <h1 className="mb-8 font-serif text-[36px] leading-[1.1] font-normal sm:text-[44px]">
            {chapter.title}
          </h1>
          <SelectableChapterText
            bookSlug={book.slug}
            chapterNumber={chapter.number}
          >
            <ChapterContent
              blocks={chapter.blocks}
              quotes={quotes}
              formatted={book.shelf === "mine"}
            />
          </SelectableChapterText>

          <section
            id="reacciones"
            aria-labelledby="reacciones-capitulo"
            className="mt-12 scroll-mt-24 border-t border-reader-line pt-7"
          >
            <h2 id="reacciones-capitulo" className="mb-3 text-sm font-semibold">
              ¿Qué te pareció este capítulo?
            </h2>
            <div className="flex flex-wrap gap-2">
              <ReactionButtons
                reactions={reactionsFor({
                  kind: "chapter",
                  bookSlug: book.slug,
                  chapterNumber: chapter.number,
                })}
                appearance={{ kind: "reader" }}
              />
              <Link
                href={routes.chapterComments(book.slug, chapter.number)}
                className="flex min-h-11 items-center rounded-full px-4 text-sm font-semibold text-inherit no-underline"
              >
                Ver comentarios del capítulo
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap justify-between gap-3">
              {previous ? (
                <Link
                  href={routes.chapter(book.slug, previous.number)}
                  className="flex min-h-12 items-center rounded-full border border-reader-line px-5 text-sm text-inherit no-underline"
                >
                  ← Capítulo {previous.number}
                </Link>
              ) : (
                <span />
              )}
              {next && (
                <Link
                  href={routes.chapter(book.slug, next.number)}
                  // Es lo más probable que se abra: con el texto ya traído, no se ve la carga.
                  prefetch
                  className="flex min-h-12 items-center rounded-full bg-reader-fg px-[22px] text-sm font-semibold text-reader-bg no-underline"
                >
                  Capítulo {next.number} →
                </Link>
              )}
            </div>
          </section>
        </article>
      </div>
    </ReaderShell>
  );
}
