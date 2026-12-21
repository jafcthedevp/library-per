import { describe, expect, it } from "vitest";
import { parseNextPath } from "@/lib/auth/next-path";
import { publicPathname, routes } from "@/lib/routes";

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

describe("rutas del perfil", () => {
  it("usan la dirección pública con @", () => {
    expect(routes.profile("ana_p")).toBe("/@ana_p");
    expect(routes.profileFollowers("ana_p")).toBe("/@ana_p/seguidores");
    expect(routes.profileFollowing("ana_p")).toBe("/@ana_p/siguiendo");
  });

  it("entrar desde un perfil vuelve a él", () => {
    const url = new URL(
      routes.signIn(routes.profile("ana_p")),
      "https://ejemplo.invalid",
    );
    expect(parseNextPath(url.searchParams.get("siguiente"))).toBe("/@ana_p");
  });
});

describe("publicPathname", () => {
  it("convierte la ruta interna del perfil en la pública", () => {
    expect(publicPathname("/perfil/ana_p")).toBe("/@ana_p");
    expect(publicPathname("/perfil/ana_p/seguidores")).toBe(
      "/@ana_p/seguidores",
    );
  });

  it("deja igual las demás", () => {
    expect(publicPathname("/@ana_p")).toBe("/@ana_p");
    expect(publicPathname("/")).toBe("/");
    expect(publicPathname("/cuenta/perfil")).toBe("/cuenta/perfil");
  });
});

describe("rutas de los Quotes de lectores", () => {
  it("chapterAtText codifica la frase, también el guion y la coma", () => {
    expect(routes.chapterAtText("a", 2, "Bien-amado, ¿sí?")).toBe(
      "/libros/a/leer/2#:~:text=Bien%2Damado%2C%20%C2%BFs%C3%AD%3F",
    );
  });

  it("Siguiendo es una ruta propia a la que se puede volver tras entrar", () => {
    expect(routes.quotesFollowing()).toBe("/quotes/siguiendo");
    expect(parseNextPath(routes.quotesFollowing())).toBe("/quotes/siguiendo");
  });

  it("entrar desde Citar conserva la cita más larga posible", () => {
    // 280 comillas: cada una ocupa nueve caracteres codificada.
    const cite = routes.chapterCite("mi-libro", 12, "“".repeat(280));
    const url = new URL(routes.signIn(cite), "https://ejemplo.invalid");
    expect(parseNextPath(url.searchParams.get("siguiente"))).toBe(cite);
  });
});
