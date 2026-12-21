import { describe, expect, it } from "vitest";
import {
  citeProblem,
  citeSelection,
  citeTextFromParam,
  noteCounterLabel,
  quoteCardColor,
} from "@/features/cite/cite-model";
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

describe("citeSelection", () => {
  const blocks = [
    { kind: "heading", text: "Un título" },
    { kind: "paragraph", text: "Era **muy** tarde y nadie llamó." },
    { kind: "paragraph", text: "Al día siguiente volvió." },
    { kind: "verse", lines: ["Primer verso,", "segundo verso."] },
    { kind: "paragraph", text: "a".repeat(400) },
  ] as const;

  it("sin texto no hay nada que citar", () => {
    expect(citeSelection(null, blocks, true)).toEqual({ kind: "empty" });
  });

  it("acepta una frase de un párrafo o de una estrofa, como la base", () => {
    expect(citeSelection("Era muy tarde", blocks, true).kind).toBe("ready");
    expect(citeSelection("verso, segundo", blocks, true).kind).toBe("ready");
  });

  it("rechaza lo que abarca dos párrafos, un título o no está", () => {
    for (const text of [
      "nadie llamó. Al día siguiente",
      "Un título",
      "No está en el capítulo",
    ]) {
      expect(citeSelection(text, blocks, true)).toEqual({
        kind: "not-found",
        text,
      });
    }
  });

  it("reconoce la selección que pasó del máximo y se cortó", () => {
    const text = citeTextFromParam("a".repeat(400));
    expect(citeSelection(text, blocks, true).kind).toBe("too-long");
  });

  it("una frase que termina en puntos suspensivos no está cortada", () => {
    expect(citeSelection("No sé…", blocks, true).kind).toBe("not-found");
    expect(
      citeSelection(
        "No sé…",
        [{ kind: "paragraph", text: "No sé… dijo." }],
        true,
      ).kind,
    ).toBe("ready");
  });
});

describe("citeProblem", () => {
  it("solo hay problema si no se puede publicar", () => {
    expect(citeProblem({ kind: "ready", text: "x" })).toBeNull();
    expect(citeProblem({ kind: "empty" })?.reason).toBe(
      "Aún no has elegido una frase.",
    );
    expect(citeProblem({ kind: "too-long", text: "x" })?.reason).toContain(
      "280",
    );
    expect(citeProblem({ kind: "not-found", text: "x" })?.advice).toContain(
      "un solo párrafo",
    );
  });
});

describe("noteCounterLabel", () => {
  it("cuenta lo que se guardará: recortado y por caracteres", () => {
    expect(noteCounterLabel("")).toBe("0/280");
    expect(noteCounterLabel("  Sí 📚 ")).toBe("4/280");
  });
});

describe("quoteCardColor", () => {
  it("da el color de cada tarjeta", () => {
    expect(quoteCardColor("vino")).toBe("#5A1F27");
    expect(quoteCardColor("indigo")).toBe("#272A5E");
  });
});
