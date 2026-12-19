import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StudioEmptyState } from "@/features/studio/studio-empty-state";

describe("Estudio sin libros propios", () => {
  it("explica que aún no hay libros y cómo cargarlos", () => {
    render(<StudioEmptyState />);
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Todavía no tienes libros propios",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("pnpm db:run")).toBeInTheDocument();
    expect(screen.getByText("pnpm cache:refresh")).toBeInTheDocument();
  });

  it("crear un libro aún no existe: el botón está deshabilitado", () => {
    render(<StudioEmptyState />);
    const button = screen.getByRole("button", { name: "Nuevo libro" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("title", "Disponible pronto");
  });

  it("permite volver a la galería", () => {
    render(<StudioEmptyState />);
    expect(
      screen.getByRole("link", { name: "Volver a la galería" }),
    ).toHaveAttribute("href", "/");
  });
});
