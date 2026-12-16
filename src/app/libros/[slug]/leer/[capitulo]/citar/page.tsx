import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronLeftIcon } from "@/components/ui/icons";
import { getPublishedChapter } from "@/lib/data/catalog";
import { publishedChapterParams } from "@/lib/data/static-params";
import { routes } from "@/lib/routes";
import { QuoteComposer } from "@/features/cite/quote-composer";
import { parseChapterParam } from "@/features/reader/reader-model";

export const metadata: Metadata = { title: "Citar un fragmento" };

export const generateStaticParams = publishedChapterParams;

export default async function CitePage({
  params,
}: PageProps<"/libros/[slug]/leer/[capitulo]/citar">) {
  const { slug, capitulo } = await params;
  const chapterNumber = parseChapterParam(capitulo);
  if (chapterNumber === null) notFound();
  const context = await getPublishedChapter(slug, chapterNumber);
  if (!context) notFound();

  const chapterHref = routes.chapter(slug, chapterNumber);

  return (
    <div className="min-h-dvh bg-night">
      <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col bg-paper text-ink">
        <header className="flex items-center gap-1 border-b border-sand-line px-2 py-3">
          <Link
            href={chapterHref}
            aria-label="Volver al capítulo"
            className="flex size-11 items-center justify-center text-ink"
          >
            <ChevronLeftIcon size={22} />
          </Link>
          <h1 className="text-[17px] font-semibold">Citar un fragmento</h1>
        </header>
        {/* useSearchParams necesita un límite de Suspense con Cache Components. */}
        <Suspense
          fallback={<p className="p-5 text-sm text-ink-muted">Cargando…</p>}
        >
          <QuoteComposer
            bookTitle={context.book.title}
            chapterNumber={chapterNumber}
            chapterHref={chapterHref}
          />
        </Suspense>
      </div>
    </div>
  );
}
