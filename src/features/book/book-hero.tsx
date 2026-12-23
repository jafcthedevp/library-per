import { Link } from "@/components/ui/link";
import { PlayIcon } from "@/components/ui/icons";
import {
  bookReadingMinutes,
  classicSourceRevisionUrl,
  formatDate,
  formatOrdinal,
  pluralize,
  publishedChapters,
} from "@/lib/domain/books";
import type { Book } from "@/lib/domain/types";
import { routes } from "@/lib/routes";

const statusLabel: Record<Book["status"], string> = {
  "en-curso": "En curso",
  completo: "Completo",
};

function eyebrowFor(book: Book): string {
  if (book.shelf === "mine") {
    return `Libro ${formatOrdinal(book.number)} · ${book.category} · ${statusLabel[book.status]}`;
  }
  return `Clásico · ${book.category} · ${book.author.name}`;
}

export function BookHero({ book }: { book: Book }) {
  const chapters = publishedChapters(book);
  const firstChapter = chapters[0];
  const minutes = bookReadingMinutes(book);

  return (
    <section
      aria-label="Libro"
      className="min-w-0 flex-[999_1_600px] animate-book-zoom"
    >
      <div
        data-theme="dark"
        className="relative h-[680px] overflow-hidden rounded-3xl text-fg"
        style={{ backgroundColor: book.coverColor }}
      >
        <span
          aria-hidden="true"
          className="absolute top-6 left-8 font-display text-[120px] leading-none text-white/30"
        >
          {formatOrdinal(book.number)}
        </span>
        <span className="absolute top-7 right-7 flex items-center gap-1.5 rounded-full bg-night/50 px-3 py-1.5 text-xs">
          <PlayIcon />
          {book.shelf === "mine"
            ? "Portada animada en loop"
            : "Clásico · Dominio público"}
        </span>
        <div className="absolute inset-x-6 bottom-6 flex flex-col gap-3.5 rounded-[18px] border border-white/20 bg-night/50 p-7 backdrop-blur-[16px]">
          <p className="text-xs tracking-[0.1em] text-fg-soft uppercase">
            {eyebrowFor(book)}
          </p>
          <h1 className="font-display text-[40px] leading-[1.05] sm:text-[52px]">
            {book.title}
          </h1>
          <p className="max-w-[620px] text-[17px] leading-normal text-fg-soft">
            {book.synopsis}
          </p>
          <ul className="flex list-none flex-wrap gap-2 p-0 text-[13px] text-fg-soft">
            <li className="rounded-full border border-white/25 px-3 py-1.5">
              {pluralize(chapters.length, "capítulo", "capítulos")}
            </li>
            <li className="rounded-full border border-white/25 px-3 py-1.5">
              {minutes} min de lectura
            </li>
            <li className="rounded-full border border-white/25 px-3 py-1.5">
              Actualizado{" "}
              <time dateTime={book.updatedAt}>
                {formatDate(book.updatedAt)}
              </time>
            </li>
          </ul>
          {book.shelf === "classics" && (
            <a
              href={classicSourceRevisionUrl(book.source)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block w-fit py-3 text-[13px] leading-5 text-fg-soft underline underline-offset-4 hover:text-fg"
            >
              Texto: Wikisource{" "}
              <span className="sr-only">(se abre en otra pestaña)</span>
            </a>
          )}
          <div className="mt-1 flex flex-wrap gap-2.5">
            {firstChapter && (
              <Link
                href={routes.chapter(book.slug, firstChapter.number)}
                className="rounded-full bg-fg px-[26px] py-[15px] text-[15px] font-semibold text-canvas no-underline"
              >
                Abrir libro
              </Link>
            )}
            <Link
              href={routes.quotes()}
              className="rounded-full border border-white/45 px-6 py-3.5 text-[15px] text-fg no-underline"
            >
              Ver Quotes
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
