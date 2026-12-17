import { describe, expect, it } from "vitest";

import {
  applyTitleOverrides,
  selectIndexLinks,
  chapterFromPage,
  classicBookToSql,
  fingerprintSource,
  parseClassicBookFile,
  parseClassicManifest,
  splitPage,
  toClassicBookFile,
  wikisourceUrl,
  type ClassicManifest,
  type FetchedPage,
} from "@/lib/classics/classic-book";
import type { Segment } from "@/lib/classics/wikisource-html";

const paragraph = (text: string): Segment => ({
  kind: "block",
  block: { kind: "paragraph", text },
});
const heading = (text: string): Segment => ({
  kind: "marker",
  source: "heading",
  text,
});
const bold = (text: string): Segment => ({
  kind: "marker",
  source: "bold",
  text,
});

const manifest: ClassicManifest = {
  slug: "aves-sin-nido",
  title: "Aves sin nido",
  category: "Narrativa",
  coverColor: "#3F5E3A",
  synopsis: "Sinopsis.",
  position: 4,
  author: { name: "Clorinda Matto de Turner", bornYear: 1852, diedYear: 1909 },
  sourcePage: "Aves sin nido (Matto de Turner)",
  unwrapLines: false,
  chapters: {
    strategy: "split",
    marker: "heading",
    pattern: "^Capítulo [IVXLC]+$",
    pages: [
      {
        page: "Aves sin nido (Matto de Turner)/Primera Parte",
        leadTitle: null,
        titlePrefix: "",
      },
    ],
  },
  titleOverrides: {},
};

describe("wikisourceUrl", () => {
  it("codifica el título como lo hace Wikisource", () => {
    expect(wikisourceUrl("Aves sin nido (Matto de Turner)")).toBe(
      "https://es.wikisource.org/wiki/Aves_sin_nido_(Matto_de_Turner)",
    );
    expect(wikisourceUrl("¡Pues bonita soy yo!")).toBe(
      "https://es.wikisource.org/wiki/%C2%A1Pues_bonita_soy_yo!",
    );
  });
});

describe("chapterFromPage", () => {
  const page: FetchedPage = {
    page: "Comentarios reales (Primera parte)/I",
    revision: 7,
    segments: [
      heading("SI HAY MUCHOS MUNDOS"),
      paragraph("Habiendo de tratar…"),
    ],
  };

  it("usa el texto del enlace como título y conserva los demás títulos como secciones", () => {
    expect(chapterFromPage(page, "I", "label")).toEqual({
      title: "I",
      source: { page: page.page, revision: 7 },
      blocks: [
        { kind: "heading", text: "Si hay muchos mundos" },
        { kind: "paragraph", text: "Habiendo de tratar…" },
      ],
    });
  });

  it("combina el enlace con el primer título de la página y no lo repite", () => {
    const chapter = chapterFromPage(page, "I", "heading");
    expect(chapter.title).toBe("I. Si hay muchos mundos");
    expect(chapter.blocks).toEqual([
      { kind: "paragraph", text: "Habiendo de tratar…" },
    ]);
  });

  it("sin título en la página, usa el enlace", () => {
    expect(
      chapterFromPage(
        { ...page, segments: [paragraph("x")] },
        "Proemio",
        "heading",
      ).title,
    ).toBe("Proemio");
  });

  it("omite el título inicial que repite el del enlace, aun con erratas", () => {
    const poem: FetchedPage = {
      page: "Terceto autóctono",
      revision: 2,
      segments: [
        heading("TERCETO AUTOOCTONO"),
        heading("I"),
        paragraph("Primera estrofa"),
        heading("II"),
        paragraph("Segunda estrofa"),
      ],
    };
    expect(chapterFromPage(poem, "Terceto autóctono", "label").blocks).toEqual([
      { kind: "heading", text: "I" },
      { kind: "paragraph", text: "Primera estrofa" },
      { kind: "heading", text: "II" },
      { kind: "paragraph", text: "Segunda estrofa" },
    ]);
  });

  it("convierte las líneas en negrita en secciones en vez de descartarlas", () => {
    const story: FetchedPage = {
      page: "El Cristo de la Agonía",
      revision: 4,
      segments: [
        paragraph("Primera parte."),
        bold("II"),
        paragraph("Segunda parte."),
      ],
    };
    expect(
      chapterFromPage(story, "El Cristo de la Agonía", "label").blocks,
    ).toEqual([
      { kind: "paragraph", text: "Primera parte." },
      { kind: "heading", text: "II" },
      { kind: "paragraph", text: "Segunda parte." },
    ]);
  });

  it("conserva un título que repite el del enlace si aparece después del texto", () => {
    const poem: FetchedPage = {
      page: "Mayo",
      revision: 1,
      segments: [paragraph("Verso"), heading("MAYO")],
    };
    expect(chapterFromPage(poem, "Mayo", "label").blocks).toEqual([
      { kind: "paragraph", text: "Verso" },
      { kind: "heading", text: "Mayo" },
    ]);
  });
});

describe("splitPage", () => {
  const page: FetchedPage = {
    page: "Obra",
    revision: 3,
    segments: [
      heading("Índice"),
      paragraph("Portada"),
      heading("Capítulo I"),
      paragraph("Uno"),
      heading("Nota"),
      paragraph("Sigue uno"),
      heading("Capítulo II"),
      paragraph("Dos"),
    ],
  };
  const pattern = /^Capítulo [IVXLC]+$/u;

  it("divide por los marcadores que cumplen el patrón y descarta lo previo", () => {
    const report = splitPage(
      page,
      { page: "Obra", leadTitle: null, titlePrefix: "Primera parte · " },
      "heading",
      pattern,
    );
    expect(report.discardedBlocks).toBe(2);
    expect(report.chapters).toEqual([
      {
        title: "Primera parte · Capítulo I",
        source: { page: "Obra", revision: 3 },
        blocks: [
          { kind: "paragraph", text: "Uno" },
          { kind: "heading", text: "Nota" },
          { kind: "paragraph", text: "Sigue uno" },
        ],
      },
      {
        title: "Primera parte · Capítulo II",
        source: { page: "Obra", revision: 3 },
        blocks: [{ kind: "paragraph", text: "Dos" }],
      },
    ]);
  });

  it("conserva el texto previo como capítulo cuando tiene título", () => {
    const report = splitPage(
      page,
      { page: "Obra", leadTitle: "Proemio", titlePrefix: "" },
      "heading",
      pattern,
    );
    expect(report.discardedBlocks).toBe(0);
    expect(report.chapters[0]).toEqual({
      title: "Proemio",
      source: { page: "Obra", revision: 3 },
      blocks: [
        { kind: "heading", text: "Índice" },
        { kind: "paragraph", text: "Portada" },
      ],
    });
  });

  it("no divide por marcadores de otro tipo", () => {
    const report = splitPage(
      { ...page, segments: [bold("I"), paragraph("Uno")] },
      { page: "Obra", leadTitle: null, titlePrefix: "" },
      "heading",
      /^I$/u,
    );
    expect(report.chapters).toEqual([]);
    expect(report.discardedBlocks).toBe(2);
  });
});

describe("applyTitleOverrides", () => {
  const chapters = [
    {
      title: "II. La descripción del perú",
      source: { page: "P", revision: 1 },
      blocks: [],
    },
    { title: "III. Otro", source: { page: "P", revision: 1 }, blocks: [] },
  ];

  it("reemplaza solo los títulos corregidos", () => {
    expect(
      applyTitleOverrides(chapters, {
        "II. La descripción del perú": "II. La descripción del Perú",
      }).map((chapter) => chapter.title),
    ).toEqual(["II. La descripción del Perú", "III. Otro"]);
  });

  it("falla con correcciones que ya no coinciden con ningún título", () => {
    expect(() =>
      applyTitleOverrides(chapters, { "IV. Viejo": "IV. Nuevo" }),
    ).toThrow("Correcciones de título sin capítulo ni sección: IV. Viejo");
  });

  it("corrige también los títulos de sección", () => {
    const proemio = {
      title: "Proemio",
      source: { page: "P", revision: 1 },
      blocks: [
        { kind: "paragraph" as const, text: "Texto." },
        {
          kind: "heading" as const,
          text: "Advertencias de la lengua del perú",
        },
      ],
    };
    expect(
      applyTitleOverrides([proemio], {
        "Advertencias de la lengua del perú":
          "Advertencias de la lengua del Perú",
      })[0]?.blocks,
    ).toEqual([
      { kind: "paragraph", text: "Texto." },
      { kind: "heading", text: "Advertencias de la lengua del Perú" },
    ]);
  });

  it("quita el título inicial que repite el título corregido", () => {
    const poem = {
      title: "La de mil",
      source: { page: "P", revision: 1 },
      blocks: [
        { kind: "heading" as const, text: "La de a mil" },
        {
          kind: "verse" as const,
          lines: ["El suertero que grita «La de a mil»,"],
        },
      ],
    };
    expect(applyTitleOverrides([poem], { "La de mil": "La de a mil" })).toEqual(
      [
        {
          title: "La de a mil",
          source: { page: "P", revision: 1 },
          blocks: [
            { kind: "verse", lines: ["El suertero que grita «La de a mil»,"] },
          ],
        },
      ],
    );
  });
});

describe("selectIndexLinks", () => {
  const links = [
    { page: "Obra de los incas", label: "Obra", missing: false },
    { page: "Obra/I", label: "I", missing: false },
    { page: "Obra/II", label: "II", missing: false },
  ];

  it("quita los enlaces excluidos por página o por texto", () => {
    expect(
      selectIndexLinks(links, ["Obra de los incas", "II"]).map(
        (link) => link.page,
      ),
    ).toEqual(["Obra/I"]);
  });

  it("falla con exclusiones que no coinciden con ningún enlace", () => {
    expect(() => selectIndexLinks(links, ["Obra completa"])).toThrow(
      "Exclusiones sin enlace en el índice: Obra completa",
    );
  });

  it("falla si queda un enlace a una página que no existe", () => {
    expect(() =>
      selectIndexLinks(
        [...links, { page: "Obra/III", label: "III", missing: true }],
        [],
      ),
    ).toThrow(
      'Enlaces a páginas que no existen (añádelos a "exclude" si es correcto omitirlos): Obra/III',
    );
  });

  it("acepta excluir un enlace roto", () => {
    expect(
      selectIndexLinks(
        [...links, { page: "Obra/III", label: "III", missing: true }],
        ["Obra/III"],
      ),
    ).toHaveLength(3);
  });
});

describe("toClassicBookFile", () => {
  const chapter = {
    title: "Capítulo I",
    source: { page: "Obra", revision: 3 },
    blocks: [{ kind: "paragraph" as const, text: "Uno" }],
  };

  it("numera los capítulos desde 1 y arma la fuente", () => {
    const file = toClassicBookFile(manifest, 99, [
      chapter,
      { ...chapter, title: "Capítulo II" },
    ]);
    expect(file.source).toEqual({
      url: "https://es.wikisource.org/wiki/Aves_sin_nido_(Matto_de_Turner)",
      revision: 99,
    });
    expect(file.chapters.map((c) => c.number)).toEqual([1, 2]);
  });

  it("falla si no hay capítulos o si alguno está vacío", () => {
    expect(() => toClassicBookFile(manifest, 1, [])).toThrow(
      "no produjo capítulos",
    );
    expect(() =>
      toClassicBookFile(manifest, 1, [{ ...chapter, blocks: [] }]),
    ).toThrow("capítulos sin texto: Capítulo I");
  });
});

describe("parseClassicManifest", () => {
  it("acepta un manifiesto válido", () => {
    expect(parseClassicManifest(JSON.parse(JSON.stringify(manifest)))).toEqual(
      manifest,
    );
  });

  it("rechaza una categoría que no es de clásicos", () => {
    expect(() =>
      parseClassicManifest({ ...manifest, category: "Romance" }),
    ).toThrow("manifest.category");
  });

  it("trata titleOverrides como opcional y valida sus valores", () => {
    const { titleOverrides: _omitted, ...withoutOverrides } = manifest;
    expect(parseClassicManifest(withoutOverrides).titleOverrides).toEqual({});
    expect(() =>
      parseClassicManifest({ ...manifest, titleOverrides: { a: "" } }),
    ).toThrow('manifest.titleOverrides["a"]');
  });

  it("rechaza un patrón inválido", () => {
    expect(() =>
      parseClassicManifest({
        ...manifest,
        chapters: { ...manifest.chapters, pattern: "(" },
      }),
    ).toThrow("manifest.chapters.pattern");
  });
});

describe("parseClassicBookFile y classicBookToSql", () => {
  const file = toClassicBookFile(manifest, 99, [
    {
      title: "Capítulo I · L'aube",
      source: { page: "Obra", revision: 3 },
      blocks: [{ kind: "paragraph", text: "Dijo: 'no'." }],
    },
  ]);

  it("valida un archivo importado y rechaza capítulos mal numerados", () => {
    const json: unknown = JSON.parse(JSON.stringify(file));
    expect(parseClassicBookFile(json)).toEqual(file);
    expect(() =>
      parseClassicBookFile({
        ...file,
        chapters: [{ ...file.chapters[0], number: 2 }],
      }),
    ).toThrow("classic.chapters[0].number");
  });

  it("rechaza una fuente que no es Wikisource", () => {
    expect(() =>
      parseClassicBookFile({
        ...file,
        source: { url: "https://ejemplo.pe/x", revision: 1 },
      }),
    ).toThrow("classic.source.url");
  });

  it("genera un único insert con las comillas escapadas", () => {
    const sql = classicBookToSql(file, "0123456789abcdef0123456789abcdef");
    expect(sql).toContain("insert into public.books");
    expect(sql).toContain("'Capítulo I · L''aube'");
    expect(sql).toContain(
      `'[{"kind":"paragraph","text":"Dijo: ''no''."}]'::jsonb`,
    );
    expect(sql).not.toMatch(/\b(update|delete|drop|truncate)\b/iu);
  });

  it("verifica la huella antes de confirmar, para no dejar una carga incompleta", () => {
    const sql = classicBookToSql(file, "0123456789abcdef0123456789abcdef");
    expect(sql.startsWith("begin;\n")).toBe(true);
    expect(sql.trimEnd().endsWith("commit;")).toBe(true);
    expect(sql).toContain("<> '0123456789abcdef0123456789abcdef'");
    expect(sql).toContain("raise exception");
    expect(sql.indexOf("raise exception")).toBeLessThan(sql.indexOf("commit;"));
  });

  it("rechaza una huella que no es md5", () => {
    expect(() => classicBookToSql(file, "x'; drop table books; --")).toThrow(
      "huella md5",
    );
  });
});

describe("fingerprintSource", () => {
  it("reproduce el texto de jsonb: claves cortas primero y separadores con espacio", () => {
    const file = toClassicBookFile(manifest, 99, [
      {
        title: "I",
        source: { page: "Obra", revision: 3 },
        blocks: [
          { kind: "verse", lines: ["uno", "«dos»"] },
          { kind: "paragraph", text: 'Dijo "sí"' },
        ],
      },
      {
        title: "II",
        source: { page: "Obra", revision: 3 },
        blocks: [{ kind: "heading", text: "II" }],
      },
    ]);
    expect(fingerprintSource(file)).toBe(
      '[{"kind": "verse", "lines": ["uno", "«dos»"]}, {"kind": "paragraph", "text": "Dijo \\"sí\\""}]' +
        '|[{"kind": "heading", "text": "II"}]',
    );
  });

  it("ordena las claves de igual largo alfabéticamente", () => {
    const file = toClassicBookFile(manifest, 99, [
      {
        title: "I",
        source: { page: "Obra", revision: 3 },
        blocks: [{ kind: "quote", quoteId: "q-1", text: "Frase" }],
      },
    ]);
    expect(fingerprintSource(file)).toBe(
      '[{"kind": "quote", "text": "Frase", "quoteId": "q-1"}]',
    );
  });
});
