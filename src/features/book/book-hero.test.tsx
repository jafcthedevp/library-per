import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BookHero } from "@/features/book/book-hero";
import { chapterSummary, classicBook, ownBook } from "@/test/builders";

describe("BookHero", () => {
  it("un clásico enlaza a la revisión de Wikisource en otra pestaña", () => {
    render(
      <BookHero
        book={classicBook(1, {
          source: {
            url: "https://es.wikisource.org/wiki/Obra_(1918)",
            revision: 42,
          },
        })}
      />,
    );
    const link = screen.getByRole("link", {
      name: "Texto: Wikisource (se abre en otra pestaña)",
    });
    expect(link).toHaveAttribute(
      "href",
      "https://es.wikisource.org/w/index.php?title=Obra_%281918%29&oldid=42",
    );
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("un libro propio no muestra fuente", () => {
    render(<BookHero book={ownBook(1)} />);
    expect(
      screen.queryByRole("link", { name: /Wikisource/u }),
    ).not.toBeInTheDocument();
  });

  it("calcula capítulos y minutos con lo publicado, a partir del recuento guardado", () => {
    render(
      <BookHero
        book={ownBook(1, {
          chapters: [
            chapterSummary(1, { wordCount: 900 }),
            chapterSummary(2, { wordCount: 1500 }),
            chapterSummary(3, { status: "borrador", wordCount: 5000 }),
          ],
        })}
      />,
    );
    expect(screen.getByText("2 capítulos")).toBeInTheDocument();
    expect(screen.getByText("12 min de lectura")).toBeInTheDocument();
  });
});
