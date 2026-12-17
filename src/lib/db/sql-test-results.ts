/**
 * Interpreta lo que devuelven las pruebas SQL de `supabase/tests/`.
 * Contrato de esos archivos: la última sentencia devuelve una fila por caso con
 * `caso` (texto), `ok` (booleano) y `detalle` (texto o nulo).
 */

export type SqlTestCase = {
  name: string;
  ok: boolean;
  detail: string | null;
};

export type SqlTestReport = {
  passed: SqlTestCase[];
  failed: SqlTestCase[];
};

export class SqlTestResultError extends Error {
  constructor(file: string, reason: string) {
    super(`${file}: ${reason}`);
    this.name = "SqlTestResultError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseCase(row: unknown, index: number, file: string): SqlTestCase {
  if (!isRecord(row))
    throw new SqlTestResultError(file, `la fila ${index + 1} no es un objeto`);
  const { caso, ok, detalle } = row;
  if (typeof caso !== "string" || caso.trim() === "")
    throw new SqlTestResultError(
      file,
      `la fila ${index + 1} no tiene un "caso" de texto`,
    );
  if (typeof ok !== "boolean")
    throw new SqlTestResultError(
      file,
      `el caso "${caso}" no tiene un "ok" booleano`,
    );
  if (detalle !== null && typeof detalle !== "string")
    throw new SqlTestResultError(
      file,
      `el caso "${caso}" tiene un "detalle" que no es texto`,
    );
  return { name: caso, ok, detail: detalle };
}

export function evaluateSqlTestRows(
  rows: readonly unknown[],
  file: string,
): SqlTestReport {
  if (rows.length === 0)
    throw new SqlTestResultError(
      file,
      "no devolvió ningún caso (la última sentencia debe devolver las filas de resultado)",
    );
  const cases = rows.map((row, index) => parseCase(row, index, file));
  return {
    passed: cases.filter((testCase) => testCase.ok),
    failed: cases.filter((testCase) => !testCase.ok),
  };
}
