import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { es } from "@/lib/i18n/dictionaries/es";
import { chapterSummary, ownBook } from "@/test/builders";
import { ChapterList } from "@/features/book/chapter-list";

describe("Lista de capítulos", () => {
  it("enlaza cada capítulo publicado, en orden y sin borradores", () => {
    render(
      <ChapterList
        texts={es.book}
        book={ownBook(1, {
          chapters: [
            chapterSummary(2, { title: "El viaje", wordCount: 900 }),
            chapterSummary(3, { title: "Secreto", status: "borrador" }),
            chapterSummary(1, { title: "La casa" }),
          ],
        })}
      />,
    );
    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/es/libros/libro-1/leer/1",
      "/es/libros/libro-1/leer/2",
    ]);
    expect(links[1]).toHaveTextContent("El viaje");
    expect(links[1]).toHaveTextContent("5 min");
    expect(screen.queryByText("Secreto")).not.toBeInTheDocument();
  });

  it("sin capítulos publicados lo dice", () => {
    render(<ChapterList texts={es.book} book={ownBook(1, { chapters: [] })} />);
    expect(
      screen.getByText("Aún no hay capítulos publicados."),
    ).toBeInTheDocument();
  });
});
