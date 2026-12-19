import { describe, expect, it } from "vitest";
import { parseNextPath } from "@/lib/auth/next-path";
import { routes } from "@/lib/routes";

describe("routes.signIn y routes.accountName", () => {
  it("sin vuelta o con vuelta a la galería no añaden parámetro", () => {
    expect(routes.signIn()).toBe("/entrar");
    expect(routes.signIn("/")).toBe("/entrar");
    expect(routes.accountName()).toBe("/cuenta/nombre");
  });

  it("codifican la ruta de vuelta en ?siguiente=", () => {
    expect(routes.signIn("/libros/a/leer/2")).toBe(
      "/entrar?siguiente=%2Flibros%2Fa%2Fleer%2F2",
    );
    expect(routes.accountName("/quotes")).toBe(
      "/cuenta/nombre?siguiente=%2Fquotes",
    );
  });

  it("la vuelta sobrevive al viaje de ida y vuelta por parseNextPath", () => {
    const next = "/libros/a/leer/2/citar?texto=hola mundo";
    const url = new URL(routes.signIn(next), "https://ejemplo.invalid");
    expect(parseNextPath(url.searchParams.get("siguiente"))).toBe(
      "/libros/a/leer/2/citar?texto=hola%20mundo",
    );
  });
});

describe("routes.chapterComments", () => {
  it("sin cita no añade parámetro", () => {
    expect(routes.chapterComments("a", 2)).toBe("/libros/a/leer/2/comentarios");
  });

  it("codifica la frase citada en ?cita=", () => {
    expect(routes.chapterComments("a", 2, "Era de noche")).toBe(
      "/libros/a/leer/2/comentarios?cita=Era+de+noche",
    );
  });
});
