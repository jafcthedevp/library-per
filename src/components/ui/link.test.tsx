import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Link } from "@/components/ui/link";
import { es } from "@/lib/i18n/dictionaries/es";
import { LanguageProvider } from "@/lib/i18n/language-context";
import { routes } from "@/lib/routes";

describe("Link", () => {
  it("añade el idioma de la página a la ruta", () => {
    render(
      <LanguageProvider language="es" errorTexts={es.error}>
        <Link href={routes.gallery()}>Galería</Link>
        <Link href={routes.book("mi-libro")}>Mi libro</Link>
      </LanguageProvider>,
    );
    expect(screen.getByRole("link", { name: "Galería" })).toHaveAttribute(
      "href",
      "/es",
    );
    expect(screen.getByRole("link", { name: "Mi libro" })).toHaveAttribute(
      "href",
      "/es/libros/mi-libro",
    );
  });
});
