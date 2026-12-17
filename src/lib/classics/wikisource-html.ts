import { parse, type HTMLElement, type Node } from "node-html-parser";

import { normalizeSpaces, unwrapHardBreaks } from "@/lib/classics/text";
import type { ChapterBlock } from "@/lib/domain/types";

/**
 * Pieza del texto en orden de lectura. Los marcadores (títulos o líneas en negrita) sirven
 * para dividir una página en capítulos; no se guardan como texto.
 */
export type Segment =
  | { kind: "marker"; source: "heading" | "bold"; text: string }
  | { kind: "block"; block: ChapterBlock };

export interface ExtractOptions {
  /** El texto conserva los saltos de línea del impreso y hay que reconstruir los párrafos. */
  unwrapLines: boolean;
}

/** Todo lo que no es texto de la obra: cabeceras, avisos, notas, numeración, navegación. */
const NOISE_SELECTOR = [
  "style",
  "script",
  "link",
  "table",
  ".noprint",
  ".ws-noexport",
  ".mw-editsection",
  "sup.reference",
  ".mw-references-wrap",
  "ol.references",
  ".pagenum",
  ".ws-pagenum",
  ".ws-summary",
  "#headertemplate",
  "#conv-idiomas",
  "#toc",
  ".toc",
].join(", ");

/**
 * Para leer un índice solo se quita la cabecera y lo que no se imprime: los enlaces a los
 * capítulos suelen estar dentro de tablas o recuadros de índice (`.ws-summary`).
 */
const INDEX_NOISE_SELECTOR = [
  "style",
  "script",
  "link",
  ".noprint",
  ".ws-noexport",
  ".mw-editsection",
  "#headertemplate",
].join(", ");

const HEADING_TAGS = new Set(["H1", "H2", "H3", "H4", "H5", "H6"]);
/** Elementos de texto en línea: se agrupan con el texto que los rodea. */
const INLINE_TAGS = new Set([
  "A",
  "ABBR",
  "B",
  "EM",
  "I",
  "SMALL",
  "SPAN",
  "STRONG",
  "SUB",
  "SUP",
  "U",
]);
/** Enlaces wiki que quedaron sin renderizar en la fuente, p. ej. `[[ |Poema anterior: ]]`. */
const UNRENDERED_WIKILINK = /\[\[[^\]]*\]\]/gu;
const TEXT_NODE = 3;
const ELEMENT_NODE = 1;

function isElement(node: Node): node is HTMLElement {
  return node.nodeType === ELEMENT_NODE;
}

function cleanRoot(html: string, noiseSelector = NOISE_SELECTOR): HTMLElement {
  // `pre` se interpreta como HTML (los poemas preformateados pueden traer `<i>`).
  const root = parse(html, {
    comment: false,
    blockTextElements: { script: true, noscript: true, style: true },
  });
  root.querySelectorAll(noiseSelector).forEach((node) => node.remove());
  return root.querySelector(".mw-parser-output") ?? root;
}

/**
 * Texto de un elemento con un salto de línea por cada `<br>`. Los saltos del código fuente
 * HTML no cuentan (son solo formato), salvo `keepSourceBreaks` en texto escaneado, donde
 * cada línea del impreso viene en su propia línea de código.
 */
function textWithBreaks(
  element: HTMLElement,
  keepSourceBreaks = false,
): string {
  const source = keepSourceBreaks
    ? element.innerHTML
    : element.innerHTML.replace(/\s+/gu, " ");
  return parse(source.replace(/<br\s*\/?>/giu, "\n")).textContent;
}

/** Estrofas a partir de un texto con un verso por línea; una línea en blanco separa estrofas. */
function verseBlocks(text: string): ChapterBlock[] {
  const stanzas: string[][] = [];
  let current: string[] = [];
  for (const rawLine of text.replace(UNRENDERED_WIKILINK, "").split("\n")) {
    const line = normalizeSpaces(rawLine);
    if (line === "") {
      if (current.length > 0) stanzas.push(current);
      current = [];
    } else {
      current.push(line);
    }
  }
  if (current.length > 0) stanzas.push(current);
  return stanzas.map((lines) => ({ kind: "verse", lines }));
}

function paragraphBlocks(
  text: string,
  options: ExtractOptions,
): ChapterBlock[] {
  const paragraphs = options.unwrapLines
    ? unwrapHardBreaks(text)
    : [normalizeSpaces(text)].filter((paragraph) => paragraph !== "");
  return paragraphs.map((paragraph) => ({
    kind: "paragraph",
    text: paragraph,
  }));
}

const BOLD_TAGS = new Set(["B", "STRONG"]);

function boldTextOf(node: Node): string {
  if (!isElement(node)) return "";
  if (BOLD_TAGS.has(node.tagName)) return node.textContent;
  return node
    .querySelectorAll("b, strong")
    .map((bold) => bold.textContent)
    .join(" ");
}

/** Texto de unos nodos cuyo único contenido está en negrita (p. ej. "<p><b>II</b></p>"). */
function boldLine(nodes: readonly Node[]): string | null {
  const text = normalizeSpaces(nodes.map((node) => node.textContent).join(""));
  if (text === "") return null;
  const boldText = normalizeSpaces(nodes.map(boldTextOf).join(" "));
  return boldText === text ? text : null;
}

function isInline(node: Node): boolean {
  return (
    node.nodeType === TEXT_NODE ||
    (isElement(node) && INLINE_TAGS.has(node.tagName))
  );
}

function pushParagraphs(
  text: string,
  options: ExtractOptions,
  out: Segment[],
): void {
  const withoutWikilinks = text.replace(UNRENDERED_WIKILINK, " ");
  for (const block of paragraphBlocks(withoutWikilinks, options))
    out.push({ kind: "block", block });
}

/** Recorre los hijos agrupando el texto en línea suelto en un solo párrafo. */
function walkChildren(
  parent: HTMLElement,
  options: ExtractOptions,
  out: Segment[],
): void {
  let inline: Node[] = [];
  const flush = () => {
    const bold = boldLine(inline);
    if (bold !== null) {
      out.push({ kind: "marker", source: "bold", text: bold });
    } else {
      const text = inline.map((node) => node.textContent).join("");
      if (text.trim() !== "") pushParagraphs(text, options, out);
    }
    inline = [];
  };
  for (const child of parent.childNodes) {
    if (isInline(child)) {
      inline.push(child);
    } else {
      flush();
      walk(child, options, out);
    }
  }
  flush();
}

function walk(node: Node, options: ExtractOptions, out: Segment[]): void {
  if (!isElement(node)) return;

  if (HEADING_TAGS.has(node.tagName)) {
    const text = normalizeSpaces(node.textContent);
    if (text !== "") out.push({ kind: "marker", source: "heading", text });
    return;
  }

  if (node.classList.contains("poem")) {
    for (const block of verseBlocks(textWithBreaks(node)))
      out.push({ kind: "block", block });
    return;
  }

  // Poemas preformateados: cada línea del texto es un verso.
  if (node.classList.contains("verse") || node.tagName === "PRE") {
    for (const block of verseBlocks(node.textContent))
      out.push({ kind: "block", block });
    return;
  }

  if (node.tagName === "P") {
    const bold = boldLine(node.childNodes);
    if (bold !== null) {
      out.push({ kind: "marker", source: "bold", text: bold });
      return;
    }
    const text = options.unwrapLines
      ? textWithBreaks(node, true)
      : node.textContent;
    pushParagraphs(text, options, out);
    return;
  }

  walkChildren(node, options, out);
}

/** Convierte el HTML renderizado de una página de Wikisource en segmentos ordenados. */
export function extractSegments(
  html: string,
  options: ExtractOptions,
): Segment[] {
  const out: Segment[] = [];
  walkChildren(cleanRoot(html), options, out);
  return out;
}

export interface IndexLink {
  /** Título exacto de la página enlazada. */
  page: string;
  /** Texto visible del enlace (sirve como título del capítulo). */
  label: string;
  /** La página no existe todavía en Wikisource (enlace rojo). */
  missing: boolean;
}

const OTHER_NAMESPACES =
  /^(Autor|Categoría|Archivo|Página|Índice|Wikisource|Ayuda|Plantilla|Especial|Usuario|Discusión)(\s|_)?.*:/u;
const MISSING_SUFFIX = " (la página no existe)";

/** Enlaces a otras obras o capítulos dentro del cuerpo de un índice, en orden. */
export function extractIndexLinks(html: string): IndexLink[] {
  const links: IndexLink[] = [];
  for (const anchor of cleanRoot(html, INDEX_NOISE_SELECTOR).querySelectorAll(
    "a[title]",
  )) {
    const href = anchor.getAttribute("href") ?? "";
    const rawTitle = anchor.getAttribute("title") ?? "";
    const missing = anchor.classList.contains("new");
    if (!href.startsWith("/wiki/") && !(missing && href.includes("redlink=1")))
      continue;
    const page = missing ? rawTitle.replace(MISSING_SUFFIX, "") : rawTitle;
    if (page === "" || OTHER_NAMESPACES.test(page)) continue;
    links.push({ page, label: normalizeSpaces(anchor.textContent), missing });
  }
  return links;
}
