import type { Metadata } from "next";
import { notFound } from "next/navigation";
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
import { communityFor } from "@/features/comments/community-props";
import { parseChapterParam } from "@/features/reader/reader-model";

export const metadata: Metadata = { title: "Comentarios del capítulo" };

export const generateStaticParams = publishedChapterParams;

export default async function ChapterCommentsPage({
  params,
}: PageProps<"/libros/[slug]/leer/[capitulo]/comentarios">) {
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
    <div className="bg-night">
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
    </div>
  );
}
