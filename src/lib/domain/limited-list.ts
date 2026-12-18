import type { LimitedList } from "@/lib/domain/types";

/** Cuántos comentarios raíz o hilos se muestran como máximo (spec 0002, paso 3). */
export const COMMUNITY_LIST_LIMIT = 50;

/**
 * Corta una lista pedida con `limit + 1` filas: si llegó una de más, hay más de las
 * que se muestran. Así se sabe sin una segunda consulta de conteo.
 */
export function takeLimited<T>(
  rows: readonly T[],
  limit: number,
): LimitedList<T> {
  if (!Number.isInteger(limit) || limit < 1) {
    throw new RangeError(`El límite debe ser un entero positivo: ${limit}`);
  }
  return { items: rows.slice(0, limit), hasMore: rows.length > limit };
}
