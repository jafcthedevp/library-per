import { Link } from "@/components/ui/link";
import { estimateReadingMinutes, publishedChapters } from "@/lib/domain/books";
import type { Book } from "@/lib/domain/types";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { fillText } from "@/lib/i18n/format";
import { routes } from "@/lib/routes";

interface ChapterListProps {
  book: Book;
  texts: Dictionary["book"];
}

/** Los capítulos publicados del libro: se puede entrar a cualquiera. */
export function ChapterList({ book, texts }: ChapterListProps) {
  const chapters = publishedChapters(book);
  return (
    <section aria-labelledby="capitulos-titulo">
      <h2 id="capitulos-titulo" className="mb-3 font-display text-[36px]">
        {texts.chapters}
      </h2>
      {chapters.length === 0 ? (
        <p className="text-fg-muted">{texts.noChapters}</p>
      ) : (
        <ol className="list-none">
          {chapters.map((chapter) => (
            <li key={chapter.number}>
              <Link
                href={routes.chapter(book.slug, chapter.number)}
                className="flex min-h-15 items-center gap-4 border-b border-line py-2 text-fg no-underline transition-[padding,background-color] duration-300 ease-stage hover:bg-surface hover:pl-3"
              >
                <span className="w-7 shrink-0 text-sm text-fg-muted tabular-nums">
                  {chapter.number}
                </span>
                <span
                  lang="es"
                  className="min-w-0 flex-1 font-display text-[22px] leading-tight"
                >
                  {chapter.title}
                </span>
                <span className="shrink-0 text-[13px] text-fg-muted">
                  {fillText(texts.chapterMinutes, {
                    count: estimateReadingMinutes(chapter.wordCount),
                  })}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
