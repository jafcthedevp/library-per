import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { getShelfBooks } from "@/lib/data/catalog";
import { Gallery } from "@/features/gallery/gallery";
import { toGalleryCard } from "@/features/gallery/gallery-model";

async function renderGallery() {
  const [mine, classics] = await Promise.all([
    getShelfBooks("mine"),
    getShelfBooks("classics"),
  ]);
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
  it("empieza en Mis libros con la primera tarjeta abierta", async () => {
    const { mine } = await renderGallery();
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
    const { classics } = await renderGallery();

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
    const { mine } = await renderGallery();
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

  it("al abrir una tarjeta plegada con el teclado, el foco pasa a Ver libro", async () => {
    const user = userEvent.setup();
    const { mine } = await renderGallery();
    const second = mine[1];
    expect(second).toBeDefined();
    if (!second) return;

    const toggle = screen.getAllByRole("button", { name: /^Mostrar / })[0];
    expect(toggle).toBeDefined();
    if (!toggle) return;
    toggle.focus();
    await user.keyboard("{Enter}");

    const link = screen.getByRole("link", { name: "Ver libro" });
    expect(link).toHaveAttribute("href", `/libros/${second.slug}`);
    expect(link).toHaveFocus();
  });
});
