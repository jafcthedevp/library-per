/** Parámetro de búsqueda con el texto que el lector seleccionó para citar. */
export const CITE_TEXT_PARAM = "texto";

/** Constructores de URL: ningún componente arma rutas a mano. */
export const routes = {
  gallery: () => "/",
  book: (slug: string) => `/libros/${slug}`,
  chapter: (slug: string, chapter: number) => `/libros/${slug}/leer/${chapter}`,
  chapterAtQuote: (slug: string, chapter: number, quoteId: string) =>
    `/libros/${slug}/leer/${chapter}#${quoteAnchorId(quoteId)}`,
  chapterComments: (slug: string, chapter: number) =>
    `/libros/${slug}/leer/${chapter}/comentarios`,
  chapterCite: (slug: string, chapter: number, selectedText?: string) => {
    const base = `/libros/${slug}/leer/${chapter}/citar`;
    if (!selectedText) return base;
    const query = new URLSearchParams({ [CITE_TEXT_PARAM]: selectedText });
    return `${base}?${query.toString()}`;
  },
  quotes: () => "/quotes",
  quoteComments: (quoteId: string) => `/quotes/${quoteId}/comentarios`,
  studio: () => "/estudio",
  studioChapter: (slug: string, chapter: number) =>
    `/estudio/${slug}/${chapter}`,
} as const;

/** Id del ancla de un Quote dentro del capítulo (permite resaltarlo con :target). */
export function quoteAnchorId(quoteId: string): string {
  return `quote-${quoteId}`;
}
