/**
 * Filtro `or` de PostgREST para seguir una lista ordenada por `(created_at, id)` de lo
 * más nuevo a lo más antiguo: lo anterior a la última fila mostrada. PostgREST no expresa
 * la comparación de filas `(created_at, id) < (x, y)`.
 *
 * Quien llama valida antes `createdAt` e `id` (el filtro es texto) y añade
 * `created_at <= createdAt`: es redundante, pero Postgres no usa un `or` como condición
 * del índice, y así el recorrido empieza en el cursor y no en lo más nuevo.
 */
export function keysetAfter(
  createdAt: string,
  idColumn: string,
  id: string,
): string {
  const at = `"${createdAt}"`;
  return `created_at.lt.${at},and(created_at.eq.${at},${idColumn}.lt.${id})`;
}
