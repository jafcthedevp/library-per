import { isSameTitle, toSentenceCase } from "@/lib/classics/text";
import type { IndexLink, Segment } from "@/lib/classics/wikisource-html";
import { parseChapterBlocks } from "@/lib/domain/chapter-blocks";
import {
  CLASSIC_CATEGORIES,
  type ChapterBlock,
  type ClassicAuthor,
  type ClassicCategory,
  type HexColor,
} from "@/lib/domain/types";

export const WIKISOURCE_ORIGIN = "https://es.wikisource.org";

/** URL pública de una página de Wikisource en español. */
export function wikisourceUrl(page: string): string {
  return `${WIKISOURCE_ORIGIN}/wiki/${encodeURIComponent(page.replaceAll(" ", "_"))}`;
}

// ---------------------------------------------------------------------------
// Manifiesto: lo que se escribe a mano para cada obra (content/classics/*.manifest.json)
// ---------------------------------------------------------------------------

export interface SplitPage {
  page: string;
  /** Título del texto que va antes del primer marcador; `null` lo descarta (portadas, índices). */
  leadTitle: string | null;
  /** Prefijo del título de cada capítulo de esta página (p. ej. "Primera parte · "). */
  titlePrefix: string;
}

export type ChapterPlan =
  /** Cada enlace del índice (`sourcePage`) es un capítulo. */
  | {
      strategy: "index-links";
      exclude: readonly string[];
      titleFrom: "label" | "heading";
    }
  /** Cada marcador (título o línea en negrita) que cumple `pattern` empieza un capítulo. */
  | {
      strategy: "split";
      marker: "heading" | "bold";
      pattern: string;
      pages: readonly SplitPage[];
    };

export interface ClassicManifest {
  slug: string;
  title: string;
  category: ClassicCategory;
  coverColor: HexColor;
  synopsis: string;
  position: number;
  author: ClassicAuthor;
  /** Página principal o índice de la obra en es.wikisource.org. */
  sourcePage: string;
  /** El texto conserva los saltos de línea del impreso (transcripción sin formato). */
  unwrapLines: boolean;
  chapters: ChapterPlan;
  /**
   * Títulos corregidos a mano tras revisar la importación (p. ej. nombres propios que
   * venían en mayúsculas): título generado → título correcto.
   */
  titleOverrides: Readonly<Record<string, string>>;
}

// ---------------------------------------------------------------------------
// Resultado importado (content/classics/*.json): se revisa en git antes de cargarlo
// ---------------------------------------------------------------------------

export interface ClassicChapterFile {
  number: number;
  title: string;
  source: { page: string; revision: number };
  blocks: ChapterBlock[];
}

export interface ClassicBookFile {
  slug: string;
  title: string;
  category: ClassicCategory;
  coverColor: HexColor;
  synopsis: string;
  position: number;
  author: ClassicAuthor;
  source: { url: string; revision: number };
  chapters: ClassicChapterFile[];
}

export interface FetchedPage {
  page: string;
  revision: number;
  segments: Segment[];
}

export interface AssembledChapter {
  title: string;
  source: { page: string; revision: number };
  blocks: ChapterBlock[];
}

export interface AssembleReport {
  chapters: AssembledChapter[];
  /** Bloques (y títulos) descartados por estar antes del primer marcador sin `leadTitle`. */
  discardedBlocks: number;
}

/**
 * Un capítulo por página; el título sale del enlace o del primer título de la página.
 * Los títulos iniciales que repiten el del capítulo se omiten; los demás títulos y las
 * líneas en negrita pasan a ser secciones del capítulo.
 */
export function chapterFromPage(
  fetched: FetchedPage,
  label: string,
  titleFrom: "label" | "heading",
): AssembledChapter {
  const titleHeading =
    titleFrom === "heading"
      ? fetched.segments.find(
          (segment): segment is Extract<Segment, { kind: "marker" }> =>
            segment.kind === "marker" && segment.source === "heading",
        )
      : undefined;
  const title =
    titleHeading === undefined
      ? label
      : `${label}. ${toSentenceCase(titleHeading.text)}`;

  const blocks: ChapterBlock[] = [];
  for (const segment of fetched.segments) {
    if (segment.kind === "block") {
      blocks.push(segment.block);
      continue;
    }
    if (segment === titleHeading) continue;
    const repeatsTitle =
      isSameTitle(segment.text, label) || isSameTitle(segment.text, title);
    if (blocks.length === 0 && repeatsTitle) continue;
    blocks.push({ kind: "heading", text: toSentenceCase(segment.text) });
  }
  return {
    title,
    source: { page: fetched.page, revision: fetched.revision },
    blocks,
  };
}

/** Divide una página en capítulos según los marcadores que cumplen el patrón. */
export function splitPage(
  fetched: FetchedPage,
  split: SplitPage,
  marker: "heading" | "bold",
  pattern: RegExp,
): AssembleReport {
  const source = { page: fetched.page, revision: fetched.revision };
  const chapters: AssembledChapter[] = [];
  const lead: ChapterBlock[] = [];
  let current: AssembledChapter | null = null;

  for (const segment of fetched.segments) {
    if (segment.kind === "marker") {
      if (segment.source === marker && pattern.test(segment.text)) {
        current = {
          title: `${split.titlePrefix}${segment.text}`,
          source,
          blocks: [],
        };
        chapters.push(current);
        continue;
      }
    }
    const block: ChapterBlock =
      segment.kind === "block"
        ? segment.block
        : { kind: "heading", text: toSentenceCase(segment.text) };
    if (current === null) lead.push(block);
    else current.blocks.push(block);
  }

  let discardedBlocks = 0;
  if (lead.length > 0) {
    if (split.leadTitle === null) {
      discardedBlocks = lead.length;
    } else {
      chapters.unshift({ title: split.leadTitle, source, blocks: lead });
    }
  }

  return { chapters, discardedBlocks };
}

/**
 * Aplica las correcciones de títulos del manifiesto, de capítulo o de sección. Si se corrige
 * el título de un capítulo, se quita la sección inicial que lo repite. Falla si una
 * corrección no coincide con nada (quedó obsoleta tras un cambio en Wikisource).
 */
export function applyTitleOverrides(
  chapters: readonly AssembledChapter[],
  overrides: Readonly<Record<string, string>>,
): AssembledChapter[] {
  const used = new Set<string>();
  const corrected = (text: string): string => {
    const replacement = overrides[text];
    if (replacement === undefined) return text;
    used.add(text);
    return replacement;
  };

  const result = chapters.map((chapter) => {
    const title = corrected(chapter.title);
    const blocks = chapter.blocks.map((block): ChapterBlock =>
      block.kind === "heading"
        ? { kind: "heading", text: corrected(block.text) }
        : block,
    );
    const [first, ...rest] = blocks;
    const repeatsTitle =
      title !== chapter.title &&
      first?.kind === "heading" &&
      isSameTitle(first.text, title);
    return { ...chapter, title, blocks: repeatsTitle ? rest : blocks };
  });

  const stale = Object.keys(overrides).filter((text) => !used.has(text));
  if (stale.length > 0) {
    throw new Error(
      `Correcciones de título sin capítulo ni sección: ${stale.join(", ")}`,
    );
  }
  return result;
}

/**
 * Enlaces del índice que se importarán como capítulos. Falla si una exclusión ya no
 * coincide con ningún enlace (por página o por texto) o si queda un enlace roto.
 */
export function selectIndexLinks(
  links: readonly IndexLink[],
  exclude: readonly string[],
): IndexLink[] {
  const stale = exclude.filter(
    (entry) =>
      !links.some((link) => link.page === entry || link.label === entry),
  );
  if (stale.length > 0) {
    throw new Error(`Exclusiones sin enlace en el índice: ${stale.join(", ")}`);
  }
  const excluded = new Set(exclude);
  const selected = links.filter(
    (link) => !excluded.has(link.page) && !excluded.has(link.label),
  );
  const missing = selected.filter((link) => link.missing);
  if (missing.length > 0) {
    throw new Error(
      `Enlaces a páginas que no existen (añádelos a "exclude" si es correcto omitirlos): ${missing
        .map((link) => link.page)
        .join(", ")}`,
    );
  }
  return selected;
}

/** Numera los capítulos y arma el archivo final. Falla si algún capítulo quedó vacío. */
export function toClassicBookFile(
  manifest: ClassicManifest,
  sourceRevision: number,
  chapters: readonly AssembledChapter[],
): ClassicBookFile {
  if (chapters.length === 0) {
    throw new Error(`${manifest.slug}: la importación no produjo capítulos`);
  }
  const empty = chapters.filter((chapter) => chapter.blocks.length === 0);
  if (empty.length > 0) {
    throw new Error(
      `${manifest.slug}: capítulos sin texto: ${empty.map((chapter) => chapter.title).join(", ")}`,
    );
  }
  return {
    slug: manifest.slug,
    title: manifest.title,
    category: manifest.category,
    coverColor: manifest.coverColor,
    synopsis: manifest.synopsis,
    position: manifest.position,
    author: manifest.author,
    source: {
      url: wikisourceUrl(manifest.sourcePage),
      revision: sourceRevision,
    },
    chapters: chapters.map((chapter, index) => ({
      number: index + 1,
      ...chapter,
    })),
  };
}

// ---------------------------------------------------------------------------
// Validación de JSON externo (manifiestos y archivos importados)
// ---------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function field(
  record: Record<string, unknown>,
  key: string,
  path: string,
): unknown {
  if (!(key in record)) throw new Error(`${path}.${key}: falta el campo`);
  return record[key];
}

function text(value: unknown, path: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${path}: se esperaba un texto no vacío`);
  }
  return value;
}

function positiveInt(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
    throw new Error(`${path}: se esperaba un entero positivo`);
  }
  return value;
}

function record(value: unknown, path: string): Record<string, unknown> {
  if (!isRecord(value)) throw new Error(`${path}: se esperaba un objeto`);
  return value;
}

function category(value: unknown, path: string): ClassicCategory {
  const found = CLASSIC_CATEGORIES.find((option) => option === value);
  if (found === undefined) {
    throw new Error(
      `${path}: categoría inválida (${CLASSIC_CATEGORIES.join(", ")})`,
    );
  }
  return found;
}

function hexColor(value: unknown, path: string): HexColor {
  const color = text(value, path);
  if (!/^#[0-9A-Fa-f]{6}$/u.test(color))
    throw new Error(`${path}: color #RRGGBB inválido`);
  return `#${color.slice(1)}`;
}

function author(value: unknown, path: string): ClassicAuthor {
  const raw = record(value, path);
  const bornYear = positiveInt(
    field(raw, "bornYear", path),
    `${path}.bornYear`,
  );
  const diedYear = positiveInt(
    field(raw, "diedYear", path),
    `${path}.diedYear`,
  );
  if (bornYear >= diedYear)
    throw new Error(`${path}: el nacimiento debe ser anterior a la muerte`);
  return {
    name: text(field(raw, "name", path), `${path}.name`),
    bornYear,
    diedYear,
  };
}

function stringList(value: unknown, path: string): string[] {
  if (!Array.isArray(value)) throw new Error(`${path}: se esperaba una lista`);
  return value.map((item: unknown, index) => text(item, `${path}[${index}]`));
}

function chapterPlan(value: unknown, path: string): ChapterPlan {
  const raw = record(value, path);
  const strategy = field(raw, "strategy", path);
  if (strategy === "index-links") {
    const titleFrom = field(raw, "titleFrom", path);
    if (titleFrom !== "label" && titleFrom !== "heading") {
      throw new Error(`${path}.titleFrom: se esperaba "label" o "heading"`);
    }
    return {
      strategy,
      exclude: stringList(field(raw, "exclude", path), `${path}.exclude`),
      titleFrom,
    };
  }
  if (strategy === "split") {
    const marker = field(raw, "marker", path);
    if (marker !== "heading" && marker !== "bold") {
      throw new Error(`${path}.marker: se esperaba "heading" o "bold"`);
    }
    const pattern = text(field(raw, "pattern", path), `${path}.pattern`);
    try {
      RegExp(pattern, "u");
    } catch (error) {
      throw new Error(`${path}.pattern: expresión regular inválida`, {
        cause: error,
      });
    }
    const pages = field(raw, "pages", path);
    if (!Array.isArray(pages) || pages.length === 0) {
      throw new Error(`${path}.pages: se esperaba al menos una página`);
    }
    return {
      strategy,
      marker,
      pattern,
      pages: pages.map((page: unknown, index) => {
        const pagePath = `${path}.pages[${index}]`;
        const rawPage = record(page, pagePath);
        const leadTitle = field(rawPage, "leadTitle", pagePath);
        const titlePrefix = field(rawPage, "titlePrefix", pagePath);
        if (typeof titlePrefix !== "string") {
          throw new Error(`${pagePath}.titlePrefix: se esperaba un texto`);
        }
        return {
          page: text(field(rawPage, "page", pagePath), `${pagePath}.page`),
          leadTitle:
            leadTitle === null
              ? null
              : text(leadTitle, `${pagePath}.leadTitle`),
          titlePrefix,
        };
      }),
    };
  }
  throw new Error(`${path}.strategy: estrategia desconocida`);
}

function bookBase(raw: Record<string, unknown>, path: string) {
  return {
    slug: text(field(raw, "slug", path), `${path}.slug`),
    title: text(field(raw, "title", path), `${path}.title`),
    category: category(field(raw, "category", path), `${path}.category`),
    coverColor: hexColor(field(raw, "coverColor", path), `${path}.coverColor`),
    synopsis: text(field(raw, "synopsis", path), `${path}.synopsis`),
    position: positiveInt(field(raw, "position", path), `${path}.position`),
    author: author(field(raw, "author", path), `${path}.author`),
  };
}

function titleOverrides(value: unknown, path: string): Record<string, string> {
  if (value === undefined) return {};
  const raw = record(value, path);
  return Object.fromEntries(
    Object.entries(raw).map(([from, to]) => [
      from,
      text(to, `${path}["${from}"]`),
    ]),
  );
}

export function parseClassicManifest(
  value: unknown,
  path = "manifest",
): ClassicManifest {
  const raw = record(value, path);
  const unwrapLines = field(raw, "unwrapLines", path);
  if (typeof unwrapLines !== "boolean")
    throw new Error(`${path}.unwrapLines: se esperaba un booleano`);
  return {
    ...bookBase(raw, path),
    sourcePage: text(field(raw, "sourcePage", path), `${path}.sourcePage`),
    unwrapLines,
    chapters: chapterPlan(field(raw, "chapters", path), `${path}.chapters`),
    titleOverrides: titleOverrides(
      raw.titleOverrides,
      `${path}.titleOverrides`,
    ),
  };
}

export function parseClassicBookFile(
  value: unknown,
  path = "classic",
): ClassicBookFile {
  const raw = record(value, path);
  const source = record(field(raw, "source", path), `${path}.source`);
  const url = text(
    field(source, "url", `${path}.source`),
    `${path}.source.url`,
  );
  if (!url.startsWith(`${WIKISOURCE_ORIGIN}/`)) {
    throw new Error(
      `${path}.source.url: debe ser una página de ${WIKISOURCE_ORIGIN}`,
    );
  }
  const chapters = field(raw, "chapters", path);
  if (!Array.isArray(chapters) || chapters.length === 0) {
    throw new Error(`${path}.chapters: se esperaba al menos un capítulo`);
  }
  return {
    ...bookBase(raw, path),
    source: {
      url,
      revision: positiveInt(
        field(source, "revision", `${path}.source`),
        `${path}.source.revision`,
      ),
    },
    chapters: chapters.map((chapter: unknown, index) => {
      const chapterPath = `${path}.chapters[${index}]`;
      const rawChapter = record(chapter, chapterPath);
      const number = positiveInt(
        field(rawChapter, "number", chapterPath),
        `${chapterPath}.number`,
      );
      if (number !== index + 1)
        throw new Error(`${chapterPath}.number: se esperaba ${index + 1}`);
      const chapterSource = record(
        field(rawChapter, "source", chapterPath),
        `${chapterPath}.source`,
      );
      return {
        number,
        title: text(
          field(rawChapter, "title", chapterPath),
          `${chapterPath}.title`,
        ),
        source: {
          page: text(
            field(chapterSource, "page", chapterPath),
            `${chapterPath}.source.page`,
          ),
          revision: positiveInt(
            field(chapterSource, "revision", chapterPath),
            `${chapterPath}.source.revision`,
          ),
        },
        blocks: parseChapterBlocks(
          field(rawChapter, "blocks", chapterPath),
          `${chapterPath}.blocks`,
        ),
      };
    }),
  };
}

// ---------------------------------------------------------------------------
// SQL de carga (solo `insert`: el MCP de Supabase acepta SQL no destructivo)
// ---------------------------------------------------------------------------

function sqlText(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

/**
 * Inserta el libro y todos sus capítulos (publicados) en una transacción que, antes de
 * confirmar, compara la huella de lo guardado con la del JSON revisado: si algo no
 * coincide, no queda nada a medias. Si el `slug` ya existe, la base lo rechaza.
 */
export function classicBookToSql(
  book: ClassicBookFile,
  expectedFingerprint: string,
): string {
  if (!/^[0-9a-f]{32}$/u.test(expectedFingerprint)) {
    throw new Error(
      `Se esperaba una huella md5, no ${JSON.stringify(expectedFingerprint)}`,
    );
  }
  const chapterRows = book.chapters
    .map(
      (chapter) =>
        `(${chapter.number}, ${sqlText(chapter.title)}, ${sqlText(JSON.stringify(chapter.blocks))}::jsonb)`,
    )
    .join(",\n    ");

  return `begin;

with new_book as (
  insert into public.books (
    slug, shelf, position, title, synopsis, category, cover_color, status,
    classic_author_name, classic_author_born, classic_author_died, source_url, source_revision
  )
  values (
    ${sqlText(book.slug)}, 'classics', ${book.position}, ${sqlText(book.title)}, ${sqlText(book.synopsis)},
    ${sqlText(book.category)}, ${sqlText(book.coverColor)}, 'completo',
    ${sqlText(book.author.name)}, ${book.author.bornYear}, ${book.author.diedYear},
    ${sqlText(book.source.url)}, ${book.source.revision}
  )
  returning id
)
insert into public.chapters (book_id, number, title, status, published_at, blocks)
select new_book.id, chapter.number, chapter.title, 'publicado', now(), chapter.blocks
from new_book, (values
    ${chapterRows}
) as chapter (number, title, blocks);

-- Si lo guardado no coincide con el JSON revisado, la transacción se deshace entera.
do $$
begin
  if (
    select md5(string_agg(c.blocks::text, '|' order by c.number))
    from public.chapters c
    join public.books b on b.id = c.book_id
    where b.slug = ${sqlText(book.slug)}
  ) <> '${expectedFingerprint}' then
    raise exception 'La huella de ${book.slug} no coincide: no se carga nada';
  end if;
end
$$;

commit;
`;
}

/** Texto de un valor JSON tal como lo escribe Postgres para `jsonb::text`. */
function jsonbText(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(jsonbText).join(", ")}]`;
  if (typeof value === "object" && value !== null) {
    // jsonb guarda las claves ordenadas: primero las más cortas, luego por bytes.
    const entries = Object.entries(value).toSorted(([a], [b]) =>
      a.length !== b.length ? a.length - b.length : a < b ? -1 : a > b ? 1 : 0,
    );
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}: ${jsonbText(item)}`).join(", ")}}`;
  }
  return JSON.stringify(value);
}

/**
 * Texto cuya huella md5 debe coincidir con
 * `md5(string_agg(blocks::text, '|' order by number))` de los capítulos cargados.
 */
export function fingerprintSource(book: ClassicBookFile): string {
  return book.chapters.map((chapter) => jsonbText(chapter.blocks)).join("|");
}
