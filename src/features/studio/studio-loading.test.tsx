import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StudioLoading } from "@/features/studio/studio-loading";

describe("StudioLoading", () => {
  it("muestra la cabecera del Estudio y avisa de que está cargando", () => {
    render(<StudioLoading />);
    expect(
      within(screen.getByRole("banner")).getByText("Estudio"),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("main")).getByText("Cargando…"),
    ).toBeInTheDocument();
  });
});
