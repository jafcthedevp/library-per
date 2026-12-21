import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronLeftIcon } from "@/components/ui/icons";
import { LoadingText } from "@/components/ui/loading-text";
import { getPublishedChapter } from "@/lib/data/catalog";
import { publishedChapterParams } from "@/lib/data/static-params";
import { routes } from "@/lib/routes";
import { QuoteComposer } from "@/features/cite/quote-composer";
import { parseChapterParam } from "@/features/reader/reader-model";

type CitePageProps = PageProps<"/libros/[slug]/leer/[capitulo]/citar">;

export const metadata: Metadata = { title: "Citar un fragmento" };

export const generateStaticParams = publishedChapterParams;

async function loadChapter(params: CitePageProps["params"]) {
  const { slug, capitulo } = await params;
  const chapterNumber = parseChapterParam(capitulo);
  if (chapterNumber === null) return null;
  return getPublishedChapter(slug, chapterNumber);
}

export default function CitePage({ params }: CitePageProps) {
  return (
    <div className="min-h-dvh bg-night">
      <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col bg-paper text-ink">
        <header className="flex items-center gap-1 border-b border-sand-line px-2 py-3">
          <Suspense fallback={<span className="size-11" />}>
            <BackToChapter params={params} />
          </Suspense>
          <h1 className="text-[17px] font-semibold">Citar un fragmento</h1>
        </header>
        <Suspense fallback={<LoadingText className="p-5 text-ink-muted" />}>
          <ChapterQuoteComposer params={params} />
        </Suspense>
      </div>
    </div>
  );
}

/** Si el capítulo no existe, `ChapterQuoteComposer` responde con la página 404. */
async function BackToChapter({ params }: Pick<CitePageProps, "params">) {
  const context = await loadChapter(params);
  if (!context) return null;
  return (
    <Link
      href={routes.chapter(context.book.slug, context.chapter.number)}
      aria-label="Volver al capítulo"
      className="flex size-11 items-center justify-center text-ink"
    >
      <ChevronLeftIcon size={22} />
    </Link>
  );
}

async function ChapterQuoteComposer({ params }: Pick<CitePageProps, "params">) {
  const context = await loadChapter(params);
  if (!context) notFound();
  return (
    <QuoteComposer
      bookTitle={context.book.title}
      chapterNumber={context.chapter.number}
      chapterHref={routes.chapter(context.book.slug, context.chapter.number)}
    />
  );
}
