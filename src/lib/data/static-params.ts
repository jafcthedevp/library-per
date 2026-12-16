import { getAllBooks } from "@/lib/data/catalog";
import { publishedChapters } from "@/lib/domain/books";

/** Parámetros `{ slug, capitulo }` de todos los capítulos publicados (prerender). */
export async function publishedChapterParams(): Promise<
  { slug: string; capitulo: string }[]
> {
  const books = await getAllBooks();
  return books.flatMap((book) =>
    publishedChapters(book).map((chapter) => ({
      slug: book.slug,
      capitulo: String(chapter.number),
    })),
  );
}
