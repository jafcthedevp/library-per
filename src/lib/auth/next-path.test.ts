import { describe, expect, it } from "vitest";
import { parseNextPath } from "@/lib/auth/next-path";

describe("parseNextPath", () => {
  it("acepta rutas internas de la lista", () => {
    expect(parseNextPath("/")).toBe("/");
    expect(parseNextPath("/libros/tradiciones-peruanas")).toBe(
      "/libros/tradiciones-peruanas",
    );
    expect(parseNextPath("/libros/a/leer/3/comentarios")).toBe(
      "/libros/a/leer/3/comentarios",
    );
    expect(parseNextPath("/quotes")).toBe("/quotes");
    expect(parseNextPath("/estudio")).toBe("/estudio");
    expect(parseNextPath("/cuenta/nombre")).toBe("/cuenta/nombre");
  });

  it("acepta los perfiles y sus listas, pero no cualquier cosa con @", () => {
    expect(parseNextPath("/@ana_p")).toBe("/@ana_p");
    expect(parseNextPath("/@ana_p/seguidores")).toBe("/@ana_p/seguidores");
    expect(parseNextPath("/@malo.example")).toBe("/");
    expect(parseNextPath("/@")).toBe("/");
    expect(parseNextPath("//ana@malo.example")).toBe("/");
  });

  it("conserva la búsqueda y el ancla", () => {
    expect(parseNextPath("/libros/a/leer/2#quote-x")).toBe(
      "/libros/a/leer/2#quote-x",
    );
    expect(parseNextPath("/libros/a/leer/2/citar?texto=hola")).toBe(
      "/libros/a/leer/2/citar?texto=hola",
    );
  });

  it("sin valor vuelve a la galería", () => {
    expect(parseNextPath(null)).toBe("/");
    expect(parseNextPath(undefined)).toBe("/");
    expect(parseNextPath("")).toBe("/");
  });

  it("si llega varias veces usa el primero", () => {
    expect(parseNextPath(["/quotes", "https://malo.example"])).toBe("/quotes");
    expect(parseNextPath(["https://malo.example", "/quotes"])).toBe("/");
    expect(parseNextPath([])).toBe("/");
  });

  it("rechaza destinos externos", () => {
    expect(parseNextPath("https://malo.example/libros")).toBe("/");
    expect(parseNextPath("//malo.example/libros")).toBe("/");
    expect(parseNextPath("/\\malo.example")).toBe("/");
    expect(parseNextPath("javascript:alert(1)")).toBe("/");
    expect(parseNextPath("libros/a")).toBe("/");
  });

  it("rechaza caracteres de control y rutas demasiado largas", () => {
    expect(parseNextPath("/libros/\na")).toBe("/");
    expect(parseNextPath("/libros/\ta")).toBe("/");
    expect(parseNextPath(`/libros/${"a".repeat(5000)}`)).toBe("/");
  });

  it("rechaza rutas fuera de la lista, también tras normalizar", () => {
    expect(parseNextPath("/entrar")).toBe("/");
    expect(parseNextPath("/api/cache/refresh")).toBe("/");
    expect(parseNextPath("/libros/../api/cache/refresh")).toBe("/");
    expect(parseNextPath("/libros/%2e%2e/api")).toBe("/");
  });
});
