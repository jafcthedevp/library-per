import { describe, expect, it } from "vitest";
import { citeTextFromParam } from "@/features/cite/cite-model";
import { routes } from "@/lib/routes";

describe("citeTextFromParam", () => {
  it("lee el texto y lo normaliza", () => {
    expect(citeTextFromParam("  una   frase ")).toBe("una frase");
  });

  it("usa el primer valor si llega repetido", () => {
    expect(citeTextFromParam(["primera", "segunda"])).toBe("primera");
  });

  it("devuelve null si falta o está vacío", () => {
    expect(citeTextFromParam(null)).toBeNull();
    expect(citeTextFromParam(undefined)).toBeNull();
    expect(citeTextFromParam("   ")).toBeNull();
  });

  it("recupera exactamente el texto codificado en la URL de citar", () => {
    const text = "¿Qué & por qué? 100 % “real”";
    const url = new URL(
      routes.chapterCite("libro-01", 3, text),
      "https://x.test",
    );
    expect(citeTextFromParam(url.searchParams.get("texto"))).toBe(text);
  });
});
