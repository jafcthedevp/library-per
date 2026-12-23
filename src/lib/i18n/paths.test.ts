import { describe, expect, it } from "vitest";

import {
  hasUnknownLanguage,
  internalPathname,
  localizePath,
  splitLanguage,
} from "@/lib/i18n/paths";
import { routes } from "@/lib/routes";

describe("localizePath", () => {
  it("pone el idioma delante y conserva la búsqueda y el ancla", () => {
    expect(localizePath("es", routes.chapter("a", 2))).toBe(
      "/es/libros/a/leer/2",
    );
    expect(localizePath("es", "/entrar?siguiente=%2Fquotes")).toBe(
      "/es/entrar?siguiente=%2Fquotes",
    );
    expect(localizePath("es", "/libros/a/leer/2#quote-1")).toBe(
      "/es/libros/a/leer/2#quote-1",
    );
    expect(localizePath("es", routes.profile("ana_p"))).toBe("/es/@ana_p");
  });

  it("la galería queda sin barra final", () => {
    expect(localizePath("es", "/")).toBe("/es");
    expect(localizePath("es", "/#sobre")).toBe("/es#sobre");
    expect(localizePath("es", "/?a=1")).toBe("/es?a=1");
  });

  it("no toca un ancla de la misma página", () => {
    expect(localizePath("es", "#libros")).toBe("#libros");
  });
});

describe("splitLanguage", () => {
  it("separa el idioma de la ruta", () => {
    expect(splitLanguage("/es")).toEqual({ language: "es", pathname: "/" });
    expect(splitLanguage("/es/")).toEqual({ language: "es", pathname: "/" });
    expect(splitLanguage("/es/estudio/a/1")).toEqual({
      language: "es",
      pathname: "/estudio/a/1",
    });
  });

  it("sin un idioma activo deja la ruta igual", () => {
    for (const pathname of ["/", "/estudio", "/pt/estudio", "/escuela"]) {
      expect(splitLanguage(pathname)).toEqual({ language: null, pathname });
    }
  });
});

describe("internalPathname", () => {
  it("quita el idioma y da la dirección pública del perfil", () => {
    expect(internalPathname("/es/perfil/ana_p/seguidores")).toBe(
      "/@ana_p/seguidores",
    );
    expect(internalPathname("/es/@ana_p")).toBe("/@ana_p");
    expect(internalPathname("/es")).toBe("/");
  });
});

describe("hasUnknownLanguage", () => {
  it("reconoce un idioma que no está activo", () => {
    expect(hasUnknownLanguage("/pt")).toBe(true);
    expect(hasUnknownLanguage("/pt/libros/a")).toBe(true);
  });

  it("no confunde los activos ni las demás rutas", () => {
    for (const pathname of ["/", "/es", "/es/quotes", "/quotes", "/@ana_p"]) {
      expect(hasUnknownLanguage(pathname)).toBe(false);
    }
  });
});
