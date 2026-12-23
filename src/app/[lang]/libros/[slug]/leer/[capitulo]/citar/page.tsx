import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SiteHeader } from "@/components/layout/site-header";
import { BackLink } from "@/components/ui/back-link";
import { getDictionary } from "@/lib/i18n/dictionary";
import { getPageLanguage } from "@/lib/i18n/page-language";
import { CiteLoading } from "@/features/cite/cite-loading";
import { getViewer } from "@/lib/auth/viewer";
import { getPublishedChapter } from "@/lib/data/catalog";
import { publishedChapterParams } from "@/lib/data/static-params";
import { CITE_TEXT_PARAM, routes } from "@/lib/routes";
import { publishQuote } from "@/features/cite/cite-actions";
import { citeSelection, citeTextFromParam } from "@/features/cite/cite-model";
import { QuoteComposer } from "@/features/cite/quote-composer";
import { parseChapterParam } from "@/features/reader/reader-model";

type CitePageProps = PageProps<"/[lang]/libros/[slug]/leer/[capitulo]/citar">;

export async function generateMetadata(): Promise<Metadata> {
  const { cite } = await getDictionary(await getPageLanguage());
  return { title: cite.title };
}

export const generateStaticParams = publishedChapterParams;

async function loadChapter(params: CitePageProps["params"]) {
  const { slug, capitulo } = await params;
  const chapterNumber = parseChapterParam(capitulo);
  if (chapterNumber === null) return null;
  return getPublishedChapter(slug, chapterNumber);
}

export default async function CitePage({
  params,
  searchParams,
}: CitePageProps) {
  const { cite } = await getDictionary(await getPageLanguage());
  return (
    <div className="min-h-dvh bg-canvas text-fg">
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1120px] px-4 pb-16 sm:px-8">
        <div className="min-h-11">
          <Suspense fallback={null}>
            <BackToChapter params={params} />
          </Suspense>
        </div>
        <h1 className="mt-1 mb-6 font-display text-[36px] leading-tight sm:text-[44px]">
          {cite.title}
        </h1>
        <Suspense fallback={<CiteLoading />}>
          <ChapterQuoteComposer params={params} searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}

/** Si el capítulo no existe, `ChapterQuoteComposer` responde con la página 404. */
async function BackToChapter({ params }: Pick<CitePageProps, "params">) {
  const context = await loadChapter(params);
  if (!context) return null;
  const { cite } = await getDictionary(await getPageLanguage());
  return (
    <BackLink
      href={routes.chapter(context.book.slug, context.chapter.number)}
      label={cite.back}
    />
  );
}

async function ChapterQuoteComposer({ params, searchParams }: CitePageProps) {
  const context = await loadChapter(params);
  if (!context) notFound();
  const { book, chapter } = context;
  const { cite } = await getDictionary(await getPageLanguage());
  const text = citeTextFromParam((await searchParams)[CITE_TEXT_PARAM]);
  return (
    <QuoteComposer
      // Otra frase es otra cita: el comentario y el aviso de publicado no se heredan.
      key={text}
      bookSlug={book.slug}
      bookTitle={book.title}
      chapterNumber={chapter.number}
      selection={citeSelection(text, chapter.blocks, book.shelf === "mine")}
      viewer={getViewer()}
      publishQuote={publishQuote}
      texts={cite}
    />
  );
}
