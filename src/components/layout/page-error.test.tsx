import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { PageError } from "@/components/layout/page-error";
import { es } from "@/lib/i18n/dictionaries/es";
import { LanguageProvider } from "@/lib/i18n/language-context";

describe("Error al cargar una página", () => {
  it("deja reintentar o salir, sin enseñar el mensaje interno", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const retry = vi.fn();
    render(
      <LanguageProvider language="es" errorTexts={es.error}>
        <PageError error={new Error("clave interna")} retry={retry} />
      </LanguageProvider>,
    );

    expect(screen.queryByText(/clave interna/u)).not.toBeInTheDocument();
    expect(log).toHaveBeenCalled();
    expect(
      screen.getByRole("link", { name: "Volver a la galería" }),
    ).toHaveAttribute("href", "/es");
    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(retry).toHaveBeenCalledOnce();
  });
});
