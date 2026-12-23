// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { proxy } from "@/proxy";

const ORIGIN = "https://ejemplo.invalid";

/** Sin cookies de sesión no hay a quién consultar: ninguna de estas pruebas usa la red. */
function visit(path: string, headers: Record<string, string> = {}) {
  return proxy(new NextRequest(`${ORIGIN}${path}`, { headers }));
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://proyecto.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_prueba");
});

describe("proxy: idioma en la dirección", () => {
  it.each([
    ["/", "/es"],
    ["/libros/a/leer/2?x=1", "/es/libros/a/leer/2?x=1"],
    ["/@ana_p", "/es/@ana_p"],
    ["/estudio", "/es/estudio"],
  ])("%s, sin idioma, lleva a %s", async (from, to) => {
    const response = await visit(from, { "accept-language": "pt-BR" });
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(`${ORIGIN}${to}`);
  });

  it("nunca redirige fuera del sitio", async () => {
    const response = await visit("//malo.example/libros");
    const location = response.headers.get("location") ?? "";
    expect(new URL(location).origin).toBe(ORIGIN);
  });

  it.each(["/pt", "/pt/libros/a"])(
    "%s, un idioma que no existe, es un 404",
    async (path) => {
      const response = await visit(path);
      expect(response.headers.get("location")).toBeNull();
      expect(response.headers.get("x-middleware-rewrite")).toContain(
        "/_no-encontrado",
      );
    },
  );

  it("pasa el idioma a las Server Actions aunque el navegador mande otro", async () => {
    const response = await visit("/es/quotes", { "x-idioma": "malo" });
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(response.headers.get("x-middleware-request-x-idioma")).toBe("es");
  });
});

describe("proxy: Estudio", () => {
  it.each(["/es/estudio", "/es/estudio/mi-libro/2"])(
    "%s sin sesión es un 404",
    async (path) => {
      const response = await visit(path);
      expect(response.headers.get("x-middleware-rewrite")).toContain(
        "/_no-encontrado",
      );
    },
  );
});
