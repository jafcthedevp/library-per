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
import { CommentsSheet } from "@/features/comments/comments-sheet";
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
  const [comments, threads] = await Promise.all([
    getComments({ kind: "chapter", bookSlug: book.slug, chapterNumber }),
    getThreads(book.slug),
  ]);

  return (
    <div className="bg-night">
      <CommentsSheet
        contextText={`Capítulo ${chapterNumber} · ${context.chapter.title}`}
        backgroundColor={deepCoverColor(book.coverColor)}
        closeHref={routes.chapter(book.slug, chapterNumber)}
        comments={comments}
        threads={threads}
      />
    </div>
  );
}
