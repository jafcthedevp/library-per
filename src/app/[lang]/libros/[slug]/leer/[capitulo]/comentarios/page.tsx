import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  getComments,
  getPublishedChapter,
  getThreads,
} from "@/lib/data/catalog";
import { publishedChapterParams } from "@/lib/data/static-params";
import { deepCoverColor } from "@/lib/color";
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
    <div className="bg-canvas">
      <Suspense fallback={<CommentsSheetLoading />}>
        <ChapterComments params={params} />
      </Suspense>
    </div>
  );
}

async function ChapterComments({
  params,
}: Pick<ChapterCommentsPageProps, "params">) {
  const { slug, capitulo } = await params;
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
      contextText={`Capítulo ${chapterNumber} · ${context.chapter.title}`}
      contextNotice={null}
      backgroundColor={deepCoverColor(book.coverColor)}
      closeHref={routes.chapter(book.slug, chapterNumber)}
      bookSlug={book.slug}
      comments={comments}
      threads={threads}
      community={communityFor(target)}
    />
  );
}
