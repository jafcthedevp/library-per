import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StudioEmptyState } from "@/features/studio/studio-empty-state";

describe("Estudio sin libros propios", () => {
  it("explica que aún no hay libros", () => {
    render(<StudioEmptyState />);
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Todavía no tienes libros propios",
      }),
    ).toBeInTheDocument();
  });

  it("lleva a crear el primer libro", () => {
    render(<StudioEmptyState />);
    expect(
      screen.getByRole("link", { name: "Crear un libro" }),
    ).toHaveAttribute("href", "/es/estudio/nuevo");
  });

  it("permite volver a la galería", () => {
    render(<StudioEmptyState />);
    expect(
      screen.getByRole("link", { name: "Volver a la galería" }),
    ).toHaveAttribute("href", "/es");
  });
});
