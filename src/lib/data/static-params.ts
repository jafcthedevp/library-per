import { getAllBooks } from "@/lib/data/catalog";
import {
  PLACEHOLDER_CHAPTER,
  PLACEHOLDER_SEGMENT,
  withPlaceholder,
} from "@/lib/data/placeholder-params";
import { publishedChapters } from "@/lib/domain/books";

/** Parámetros `{ slug, capitulo }` de todos los capítulos publicados (prerender). */
export async function publishedChapterParams(): Promise<
  { slug: string; capitulo: string }[]
> {
  const books = await getAllBooks();
  return withPlaceholder(
    books.flatMap((book) =>
      publishedChapters(book).map((chapter) => ({
        slug: book.slug,
        capitulo: String(chapter.number),
      })),
    ),
    { slug: PLACEHOLDER_SEGMENT, capitulo: PLACEHOLDER_CHAPTER },
  );
}
