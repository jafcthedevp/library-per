import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QuoteComposer } from "@/features/cite/quote-composer";
import { SITE_NAME } from "@/lib/site";

const searchParams = vi.hoisted(() => ({ current: new URLSearchParams() }));

vi.mock("next/navigation", () => ({
  useSearchParams: () => searchParams.current,
}));

function renderComposer() {
  render(
    <QuoteComposer
      bookTitle="Mi libro"
      chapterNumber={3}
      chapterHref="/libros/libro-01/leer/3"
    />,
  );
}

describe("Citar un fragmento", () => {
  beforeEach(() => {
    searchParams.current = new URLSearchParams();
  });

  it("muestra la frase seleccionada en el texto y en la tarjeta", () => {
    searchParams.current = new URLSearchParams({
      texto: "Una frase inolvidable",
    });
    renderComposer();

    expect(screen.getByText("Una frase inolvidable")).toBeInTheDocument();
    expect(screen.getByText("“Una frase inolvidable”")).toBeInTheDocument();
    expect(screen.getByText("Mi libro · Cap. 3")).toBeInTheDocument();
  });

  it("sin frase invita a volver al capítulo", () => {
    renderComposer();

    expect(
      screen.getByRole("link", { name: "Vuelve al capítulo" }),
    ).toHaveAttribute("href", "/libros/libro-01/leer/3");
    expect(screen.getByText("“Tu frase aparecerá aquí”")).toBeInTheDocument();
  });

  it("cambia el color de la tarjeta", async () => {
    const user = userEvent.setup();
    renderComposer();

    expect(screen.getByRole("button", { name: "Vino" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await user.click(screen.getByRole("button", { name: "Índigo" }));

    expect(screen.getByRole("button", { name: "Índigo" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Vino" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("publicar está deshabilitado hasta tener inicio de sesión", () => {
    renderComposer();
    expect(
      screen.getByRole("button", { name: `Publicar en ${SITE_NAME}` }),
    ).toBeDisabled();
  });
});
