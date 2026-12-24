import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SiteHeader } from "@/components/layout/site-header";
import {
  getComments,
  getPublishedChapter,
  getThreads,
} from "@/lib/data/catalog";
import { publishedChapterParams } from "@/lib/data/static-params";
import { getDictionary } from "@/lib/i18n/dictionary";
import { getPageLanguage } from "@/lib/i18n/page-language";
import { routes } from "@/lib/routes";
import type { CommentTarget } from "@/lib/domain/types";
import { CommentsSheet } from "@/features/comments/comments-sheet";
import { CommentsSheetLoading } from "@/features/comments/comments-sheet-loading";
import { communityFor } from "@/features/comments/community-props";
import { parseChapterParam } from "@/features/reader/reader-model";

type ChapterCommentsPageProps =
  PageProps<"/[lang]/libros/[slug]/leer/[capitulo]/comentarios">;

export const metadata: Metadata = { title: "Comentarios del capítulo" };

export const generateStaticParams = publishedChapterParams;

export default function ChapterCommentsPage({
  params,
}: ChapterCommentsPageProps) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas text-fg">
      <div className="hidden lg:contents">
        <SiteHeader />
      </div>
      <div className="mx-auto flex w-full max-w-[1320px] flex-1 flex-col lg:px-8">
        <Suspense fallback={<CommentsSheetLoading />}>
          <ChapterComments params={params} />
        </Suspense>
      </div>
    </div>
  );
}

async function ChapterComments({
  params,
}: Pick<ChapterCommentsPageProps, "params">) {
  const { slug, capitulo } = await params;
  const { comments: texts } = await getDictionary(await getPageLanguage());
  const chapterNumber = parseChapterParam(capitulo);
  if (chapterNumber === null) notFound();
  const context = await getPublishedChapter(slug, chapterNumber);
  if (!context) notFound();

  const { book } = context;
  const target: CommentTarget = {
    kind: "chapter",
    bookSlug: book.slug,
    chapterNumber,
  };
  const [comments, threads] = await Promise.all([
    getComments(target),
    getThreads(book.slug),
  ]);

  return (
    <CommentsSheet
      texts={texts}
      contextText={`Capítulo ${chapterNumber} · ${context.chapter.title}`}
      contextNotice={null}
      art={{
        category: book.category,
        coverColor: book.coverColor,
        number: book.number,
      }}
      closeHref={routes.chapter(book.slug, chapterNumber)}
      bookSlug={book.slug}
      comments={comments}
      threads={threads}
      community={communityFor(target)}
    />
  );
}
