import { ViewTransition } from "react";

import { buttonClassName } from "@/components/ui/button-styles";
import { Link } from "@/components/ui/link";
import { cn } from "@/lib/cn";
import {
  bookReadingMinutes,
  classicSourceRevisionUrl,
  formatDate,
  publishedChapters,
} from "@/lib/domain/books";
import type { Book } from "@/lib/domain/types";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { countText, fillText } from "@/lib/i18n/format";
import type { Language } from "@/lib/i18n/languages";
import { routes } from "@/lib/routes";
import { BookArt } from "@/features/book-art/book-art";
import { bookArtTransition } from "@/features/book-art/book-art-transition";

interface BookHeroProps {
  book: Book;
  language: Language;
  texts: Pick<Dictionary, "book" | "categories">;
}

/** Cabecera de la ficha: la misma imagen de la galería, con los datos en vidrio. */
export function BookHero({ book, language, texts }: BookHeroProps) {
  const chapters = publishedChapters(book);
  const firstChapter = chapters[0];
  const minutes = bookReadingMinutes(book);
  const { book: labels, categories } = texts;
  const credit =
    book.shelf === "classics"
      ? [
          `${book.author.name} (${book.author.bornYear}–${book.author.diedYear})`,
          categories[book.category],
          labels.publicDomain,
        ]
      : [
          categories[book.category],
          book.status === "completo" ? labels.complete : labels.ongoing,
        ];

  return (
    <section
      aria-label={labels.label}
      data-theme="dark"
      data-active="true"
      className="group/art relative flex min-h-[clamp(440px,62vh,600px)] items-end overflow-hidden rounded-[40px] bg-night p-3.5 pt-40 text-fg sm:p-7"
    >
      <ViewTransition
        name={bookArtTransition(book.slug)}
        share="book-art"
        default="none"
      >
        <BookArt
          source={{
            category: book.category,
            coverColor: book.coverColor,
            number: book.number,
          }}
        />
      </ViewTransition>

      <div className="relative w-full max-w-[640px] rounded-[28px] border border-white/20 bg-night/70 p-5 backdrop-blur-[20px] book-panel sm:p-7">
        <h1
          lang="es"
          className="font-display text-[40px] leading-none text-balance sm:text-[56px]"
        >
          {book.title}
        </h1>
        <p className="mt-3 text-sm text-fg-soft">{credit.join(" · ")}</p>
        {book.shelf === "mine" && (
          <p lang="es" className="mt-3 max-w-[56ch] font-medium">
            {book.hook}
          </p>
        )}
        <p lang="es" className="mt-3 max-w-[56ch] text-fg-soft">
          {book.synopsis}
        </p>
        <ul className="mt-4 flex list-none flex-wrap gap-x-4 gap-y-1 text-[13px] text-fg-soft">
          <li>{countText(language, labels.chapterCount, chapters.length)}</li>
          {minutes > 0 && (
            <li>{fillText(labels.readingTime, { count: minutes })}</li>
          )}
          <li>
            {labels.updated}{" "}
            <time dateTime={book.updatedAt}>{formatDate(book.updatedAt)}</time>
          </li>
        </ul>
        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          {firstChapter && (
            <Link
              href={routes.chapter(book.slug, firstChapter.number)}
              className={buttonClassName("primary")}
            >
              {labels.open}
            </Link>
          )}
          <Link
            href={routes.quotes()}
            className={cn(buttonClassName("secondary"), "border-white/45")}
          >
            {labels.quotes}
          </Link>
          {book.shelf === "classics" && (
            <a
              href={classicSourceRevisionUrl(book.source)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center px-2 text-[13px] text-fg-soft underline underline-offset-4 hover:text-fg"
            >
              {labels.source} <span className="sr-only">{labels.newTab}</span>
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
