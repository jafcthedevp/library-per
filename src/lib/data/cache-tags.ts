/**
 * Etiquetas de caché de los datos (spec 0002, "Caché"). Las usan `catalog.ts` al
 * guardar y quien invalida: el Estudio al publicar y `POST /api/cache/refresh`.
 */

/** Libros, capítulos y Quotes: cambian poco y solo los escribe el autor. */
export const CATALOG_TAG = "catalog";
