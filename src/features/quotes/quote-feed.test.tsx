import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { QuoteFeed } from "@/features/quotes/quote-feed";
import type { FeedItem } from "@/features/quotes/quote-feed-model";

function item(n: number, bookSlug: string): FeedItem {
  return {
    quoteId: `q-${n}`,
    text: `Fragmento ${n}`,
    bookSlug,
    bookTitle: `Libro ${bookSlug}`,
    bookNumberLabel: "01",
    category: "Romance",
    chapterNumber: n,
    chapterTitle: `Capítulo ${n}`,
    coverColor: "#8C2F39",
  };
}

const items = [item(1, "a"), item(2, "b"), item(3, "a")];

describe("Feed de Quotes", () => {
  it("muestra el primer fragmento y enlaza al capítulo en el punto exacto", () => {
    render(<QuoteFeed items={items} />);

    expect(screen.getByText("“Fragmento 1”")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Leer este capítulo" }),
    ).toHaveAttribute("href", "/libros/a/leer/1#quote-q-1");
    expect(screen.getByText(/Fragmento 1 de 3/u)).toBeInTheDocument();
  });

  it("avanza al siguiente fragmento y vuelve al inicio al final", async () => {
    const user = userEvent.setup();
    render(<QuoteFeed items={items} />);
    const next = screen.getByRole("button", { name: "Siguiente fragmento" });

    await user.click(next);
    expect(screen.getByText("“Fragmento 2”")).toBeInTheDocument();
    await user.click(next);
    await user.click(next);
    expect(screen.getByText("“Fragmento 1”")).toBeInTheDocument();
  });

  it("recuerda el Me gusta de cada fragmento", async () => {
    const user = userEvent.setup();
    render(<QuoteFeed items={items} />);
    const like = () => screen.getByRole("button", { name: "Me gusta" });

    await user.click(like());
    expect(like()).toHaveAttribute("aria-pressed", "true");

    await user.click(
      screen.getByRole("button", { name: "Siguiente fragmento" }),
    );
    expect(like()).toHaveAttribute("aria-pressed", "false");
  });

  it("Este libro muestra solo los fragmentos del libro actual", async () => {
    const user = userEvent.setup();
    render(<QuoteFeed items={items} />);

    await user.click(screen.getByRole("button", { name: "Este libro" }));

    expect(screen.getByText(/Fragmento 1 de 2/u)).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Siguiente fragmento" }),
    );
    expect(screen.getByText("“Fragmento 3”")).toBeInTheDocument();
  });

  it("el enlace Citar lleva el texto del fragmento", () => {
    render(<QuoteFeed items={items} />);
    expect(screen.getByRole("link", { name: "Citar" })).toHaveAttribute(
      "href",
      "/libros/a/leer/1/citar?texto=Fragmento+1",
    );
  });

  it("muestra un estado vacío si no hay Quotes", () => {
    render(<QuoteFeed items={[]} />);
    expect(
      screen.getByText("Todavía no hay Quotes publicados."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Ir a la galería" }),
    ).toHaveAttribute("href", "/");
  });
});
