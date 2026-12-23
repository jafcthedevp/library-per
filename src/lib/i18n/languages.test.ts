import { describe, expect, it } from "vitest";

import { chooseLanguage, parseLanguage } from "@/lib/i18n/languages";

const supported = ["es", "en", "fr", "it", "de"] as const;

function choose(acceptLanguage: string | null, chosen?: string) {
  return chooseLanguage({ chosen, acceptLanguage, supported, fallback: "es" });
}

describe("parseLanguage", () => {
  it("solo acepta un idioma activo, escrito tal cual", () => {
    expect(parseLanguage("es")).toBe("es");
    expect(parseLanguage("ES")).toBeNull();
    expect(parseLanguage("pt")).toBeNull();
    expect(parseLanguage("")).toBeNull();
    expect(parseLanguage(null)).toBeNull();
    expect(parseLanguage(undefined)).toBeNull();
  });
});

describe("chooseLanguage", () => {
  it("usa el idioma del navegador, sin la región", () => {
    expect(choose("fr")).toBe("fr");
    expect(choose("de-AT,de;q=0.9")).toBe("de");
  });

  it("respeta el orden de preferencia, no el de escritura", () => {
    expect(choose("en;q=0.4, it;q=0.8")).toBe("it");
    expect(choose("pt-BR, pt;q=0.9, en;q=0.5")).toBe("en");
  });

  it("no usa un idioma que el navegador rechaza o que no se entiende", () => {
    expect(choose("fr;q=0")).toBe("es");
    expect(choose("fr;q=mal")).toBe("es");
  });

  it("si no pide ninguno de los activos, vuelve al de por defecto", () => {
    expect(choose("pt")).toBe("es");
    expect(choose("*")).toBe("es");
    expect(choose("")).toBe("es");
    expect(choose(null)).toBe("es");
  });

  it("lo elegido a mano gana al navegador, si es válido", () => {
    expect(choose("fr", "de")).toBe("de");
    expect(choose("fr", "../malo")).toBe("fr");
  });
});
