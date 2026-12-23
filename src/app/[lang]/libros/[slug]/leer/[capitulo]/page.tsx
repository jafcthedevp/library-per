import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import { notFound } from "next/navigation";
import { Suspense, ViewTransition } from "react";
import { cn } from "@/lib/cn";
import { getPublishedChapter } from "@/lib/data/catalog";
import { publishedChapterParams } from "@/lib/data/static-params";
import { getDictionary } from "@/lib/i18n/dictionary";
import { fillText } from "@/lib/i18n/format";
import { getPageLanguage } from "@/lib/i18n/page-language";
import { routes } from "@/lib/routes";
import { ReactionButtons } from "@/features/book/reaction-buttons";
import { reactionsFor } from "@/features/book/reaction-props";
import { ChapterContent } from "@/features/reader/chapter-content";
import { ChapterIndex } from "@/features/reader/chapter-index";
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
  const { reader } = await getDictionary(await getPageLanguage());
  const title = fillText(reader.title, { number: context.chapter.number });
  return { title: `${title} · ${context.book.title}` };
}

export default function ReaderPage({ params }: ReaderPageProps) {
  return (
    <Suspense fallback={<ReaderLoading />}>
      <Reader params={params} />
    </Suspense>
  );
}

/** El texto nuevo entra desde el lado al que se pasa la página. */
const turn = {
  "turn-next": "turn-next",
  "turn-back": "turn-back",
  default: "none",
} as const;

async function Reader({ params }: Pick<ReaderPageProps, "params">) {
  const context = await loadChapter(params);
  if (!context) notFound();

  const { reader: texts } = await getDictionary(await getPageLanguage());
  const { book, chapter, chapters, position, quotes } = context;
  const { previous, next } = adjacentChapters(chapters, chapter.number);
  const items = chapterNavItems(chapters, chapter.number);

  return (
    <ReaderShell
      bookSlug={book.slug}
      bookTitle={book.title}
      position={position}
      chapters={items}
      texts={texts}
    >
      <main className="mx-auto grid max-w-[1200px] justify-center gap-x-12 px-4 pt-10 pb-16 sm:px-6 lg:grid-cols-[250px_minmax(0,680px)]">
        <ChapterIndex
          bookSlug={book.slug}
          items={items}
          texts={texts}
          className="sticky top-24 hidden max-h-[calc(100dvh-7.5rem)] flex-col self-start lg:flex"
        />
        <ViewTransition name="chapter" share={turn} default="none">
          <article className="min-w-0">
            <p className="mb-2 text-[13px] tracking-[0.1em] text-accent uppercase">
              {fillText(texts.title, { number: chapter.number })}
            </p>
            <h1
              lang="es"
              className="mb-8 font-display text-[38px] leading-[1.1] text-balance sm:text-[52px]"
            >
              {chapter.title}
            </h1>
            <SelectableChapterText
              bookSlug={book.slug}
              chapterNumber={chapter.number}
              texts={texts}
            >
              <ChapterContent
                blocks={chapter.blocks}
                quotes={quotes}
                formatted={book.shelf === "mine"}
                arrivedText={texts.arrived}
              />
            </SelectableChapterText>

            <section
              id="reacciones"
              aria-labelledby="reacciones-capitulo"
              className="mt-12 scroll-mt-24 border-t border-line pt-7"
            >
              <h2
                id="reacciones-capitulo"
                className="mb-4 font-display text-2xl"
              >
                {texts.opinion}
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
                  className="flex min-h-11 items-center rounded-full px-4 text-sm font-semibold text-fg no-underline hover:bg-surface-strong"
                >
                  {texts.comments}
                </Link>
              </div>
            </section>

            <nav
              aria-label={texts.turn}
              className="mt-10 grid gap-3 sm:grid-cols-2"
            >
              {previous && (
                <ChapterTurn
                  direction="turn-back"
                  href={routes.chapter(book.slug, previous.number)}
                  label={texts.previous}
                  title={previous.title}
                />
              )}
              {next && (
                <ChapterTurn
                  direction="turn-next"
                  href={routes.chapter(book.slug, next.number)}
                  label={texts.next}
                  title={next.title}
                />
              )}
            </nav>
          </article>
        </ViewTransition>
      </main>
    </ReaderShell>
  );
}

interface ChapterTurnProps {
  direction: "turn-back" | "turn-next";
  href: string;
  label: string;
  title: string;
}

function ChapterTurn({ direction, href, label, title }: ChapterTurnProps) {
  const isNext = direction === "turn-next";
  return (
    <Link
      href={href}
      // El siguiente es lo más probable: con el texto ya traído, no se ve la carga.
      prefetch={isNext ? true : undefined}
      transitionTypes={[direction]}
      className={cn(
        "flex min-h-20 flex-col justify-center gap-1 rounded-[24px] border border-line px-6 py-4 text-fg no-underline transition-colors duration-150 hover:border-fg",
        isNext && "sm:col-start-2 sm:text-right",
      )}
    >
      <span className="text-[13px] text-fg-muted">{label}</span>
      <span lang="es" className="font-display text-[22px] leading-tight">
        {title}
      </span>
    </Link>
  );
}
