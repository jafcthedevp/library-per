/**
 * Un archivo SQL se envía con el protocolo "simple" de Postgres, que admite varias
 * sentencias. El cliente `postgres` devuelve las filas de la única sentencia, o una
 * lista con las filas de cada sentencia si hay varias. Aquí se obtienen siempre las
 * filas de la última, que es la que informa del resultado (p. ej. las pruebas SQL).
 */

export function lastStatementRows(result: unknown): unknown[] {
  if (!Array.isArray(result))
    throw new TypeError(
      "Se esperaba una lista de filas como resultado de la consulta",
    );
  const items: unknown[] = result;
  const isPerStatement = items.length > 0 && items.every(Array.isArray);
  if (!isPerStatement) return items;
  const last: unknown = items.at(-1);
  if (!Array.isArray(last)) return [];
  const rows: unknown[] = last;
  return rows;
}
