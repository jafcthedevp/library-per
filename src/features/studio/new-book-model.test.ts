import { describe, expect, it } from "vitest";

import {
  BOOK_SLUG_BASE_MAX_LENGTH,
  NEW_BOOK_FIELDS,
  firstInvalidField,
  readNewBookInput,
  slugify,
  validateNewBook,
  type NewBookInput,
} from "@/features/studio/new-book-model";
import { isBookSlug } from "@/lib/domain/identifiers";

const valid: NewBookInput = {
  title: "Cartas de Barranco",
  hook: "Un amor que se escribía a mano.",
  synopsis: "Dos vecinos.\n\nUn malecón.",
  category: "Romance",
  cover: "vino",
};

describe("validateNewBook", () => {
  it("acepta un libro válido y resuelve el color de la paleta", () => {
    expect(validateNewBook(valid)).toEqual({
      ok: true,
      book: {
        title: "Cartas de Barranco",
        hook: "Un amor que se escribía a mano.",
        synopsis: "Dos vecinos.\n\nUn malecón.",
        category: "Romance",
        coverColor: "#8C2F39",
      },
    });
  });

  it("normaliza los espacios del título y del gancho y conserva los párrafos de la sinopsis", () => {
    const result = validateNewBook({
      ...valid,
      title: "  Cartas   de\nBarranco ",
      hook: " Una  frase. ",
      synopsis: "  Uno.\r\n\r\nDos.  ",
    });

    expect(result).toMatchObject({
      ok: true,
      book: {
        title: "Cartas de Barranco",
        hook: "Una frase.",
        synopsis: "Uno.\n\nDos.",
      },
    });
  });

  it("señala cada campo vacío o inválido a la vez", () => {
    expect(
      validateNewBook({
        title: " ",
        hook: "",
        synopsis: "\n",
        category: "Narrativa",
        cover: "#8C2F39",
      }),
    ).toEqual({
      ok: false,
      errors: {
        title: "Escribe el título del libro.",
        hook: "Escribe el gancho: una frase para la ficha del libro.",
        synopsis: "Escribe la sinopsis.",
        category: "Elige una categoría.",
        cover: "Elige un color de portada.",
      },
    });
  });

  it.each([
    ["title", 120, "El título admite 120 caracteres (tienes 121)."],
    ["hook", 200, "El gancho admite 200 caracteres (tienes 201)."],
    ["synopsis", 2000, "La sinopsis admite 2000 caracteres (tienes 2001)."],
  ] as const)("limita %s a %i caracteres", (field, limit, message) => {
    expect(validateNewBook({ ...valid, [field]: "😀".repeat(limit) }).ok).toBe(
      true,
    );
    expect(
      validateNewBook({ ...valid, [field]: "a".repeat(limit + 1) }),
    ).toEqual({ ok: false, errors: { [field]: message } });
  });
});

describe("readNewBookInput", () => {
  it("lee cada campo y trata como vacío lo que falta o no es texto", () => {
    const formData = new FormData();
    formData.set(NEW_BOOK_FIELDS.title, "Título");
    formData.set(NEW_BOOK_FIELDS.cover, new Blob(["x"]));

    expect(readNewBookInput(formData)).toEqual({
      title: "Título",
      hook: "",
      synopsis: "",
      category: "",
      cover: "",
    });
  });
});

describe("slugify", () => {
  it.each([
    ["Cartas de Barranco", "cartas-de-barranco"],
    ["El niño y la cigüeña", "el-nino-y-la-ciguena"],
    ["¿Quién mató a Palomino?", "quien-mato-a-palomino"],
    ["  Amor   en   Lima 1990 ", "amor-en-lima-1990"],
    ["Café — & — té", "cafe-te"],
    ["ÁRBOL", "arbol"],
  ])("%j → %j", (title, slug) => {
    expect(slugify(title)).toBe(slug);
  });

  it("sin letras ni números usa un slug genérico", () => {
    expect(slugify("¿¡…!?")).toBe("libro");
    expect(slugify("😀😀")).toBe("libro");
  });

  it("recorta a 60 caracteres sin partir una palabra", () => {
    const slug = slugify(
      "Una historia muy larga sobre los veranos de la infancia en Chorrillos y Barranco",
    );
    expect(slug).toBe(
      "una-historia-muy-larga-sobre-los-veranos-de-la-infancia-en",
    );
    expect(slug.length).toBeLessThanOrEqual(BOOK_SLUG_BASE_MAX_LENGTH);
  });

  it("corta justo en el límite si ahí termina una palabra", () => {
    const title = `${"a".repeat(30)} ${"b".repeat(29)} final`;
    expect(slugify(title)).toBe(`${"a".repeat(30)}-${"b".repeat(29)}`);
  });

  it("una sola palabra larguísima se corta a 60", () => {
    expect(slugify("x".repeat(80))).toBe("x".repeat(60));
  });

  it("el resultado siempre es un slug válido", () => {
    for (const title of ["Hola", "Ñ", "--a--", "1 2 3", "x".repeat(200)]) {
      expect(isBookSlug(slugify(title))).toBe(true);
    }
  });
});

describe("firstInvalidField", () => {
  it("sigue el orden del formulario", () => {
    expect(firstInvalidField({ cover: "x", hook: "y" })).toBe("hook");
    expect(firstInvalidField({ category: "x" })).toBe("category");
  });

  it("sin errores devuelve null", () => {
    expect(firstInvalidField({})).toBeNull();
  });
});
