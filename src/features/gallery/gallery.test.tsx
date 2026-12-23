import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { Book } from "@/lib/domain/types";
import { Gallery } from "@/features/gallery/gallery";
import { toGalleryCard } from "@/features/gallery/gallery-model";
import { classicBook, ownBook } from "@/test/builders";

const defaultMine = [
  ownBook(1, { category: "Romance" }),
  ownBook(2, { category: "Anécdotas" }),
  ownBook(3, { category: "Romance" }),
];
const defaultClassics = [
  classicBook(1, { category: "Narrativa" }),
  classicBook(2, { category: "Poesía" }),
];

function renderGallery(
  mine: readonly Book[] = defaultMine,
  classics: readonly Book[] = defaultClassics,
) {
  render(
    <Gallery
      shelves={{
        mine: mine.map(toGalleryCard),
        classics: classics.map(toGalleryCard),
      }}
    />,
  );
  return { mine, classics };
}

function bookList() {
  return within(screen.getByRole("region", { name: "Libros" })).getByRole(
    "list",
  );
}

describe("Galería", () => {
  it("empieza en Mis libros con la primera tarjeta abierta", () => {
    const { mine } = renderGallery();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Romance, anécdotas e historias",
    );
    expect(within(bookList()).getAllByRole("listitem")).toHaveLength(
      mine.length,
    );
    expect(screen.getAllByRole("link", { name: "Ver libro" })).toHaveLength(1);
  });

  it("cambia al estante de clásicos y muestra la nota de dominio público", async () => {
    const user = userEvent.setup();
    const { classics } = renderGallery();

    await user.click(screen.getByRole("button", { name: "Clásicos peruanos" }));

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Clásicos peruanos",
    );
    expect(within(bookList()).getAllByRole("listitem")).toHaveLength(
      classics.length,
    );
    expect(
      screen.getByText(/autores fallecidos hace más de 70 años/u),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Poesía" })).toBeInTheDocument();
  });

  it("filtra por categoría", async () => {
    const user = userEvent.setup();
    const { mine } = renderGallery();
    const romance = mine.filter((b) => b.category === "Romance");

    await user.click(screen.getByRole("button", { name: "Romance" }));

    expect(screen.getByRole("button", { name: "Romance" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(within(bookList()).getAllByRole("listitem")).toHaveLength(
      romance.length,
    );
  });

  it("con el estante vacío lo dice, sin confundirlo con un filtro", () => {
    renderGallery([], defaultClassics);
    expect(
      screen.getByText("Aún no hay libros en este estante."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("al abrir una tarjeta plegada con el teclado, el foco pasa a Ver libro", async () => {
    const user = userEvent.setup();
    const { mine } = renderGallery();
    const second = mine[1];
    expect(second).toBeDefined();
    if (!second) return;

    const toggle = screen.getAllByRole("button", { name: /^Mostrar / })[0];
    expect(toggle).toBeDefined();
    if (!toggle) return;
    toggle.focus();
    await user.keyboard("{Enter}");

    const link = screen.getByRole("link", { name: "Ver libro" });
    expect(link).toHaveAttribute("href", `/es/libros/${second.slug}`);
    expect(link).toHaveFocus();
  });
});
