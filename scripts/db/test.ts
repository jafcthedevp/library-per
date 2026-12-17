/**
 * Ejecuta las pruebas SQL de `supabase/tests/` contra la base de Supabase.
 *
 *   pnpm db:test                 todas las pruebas
 *   pnpm db:test <archivo.sql>…  solo las indicadas
 *
 * Cada archivo deshace lo que crea y termina con una consulta que devuelve una fila
 * por caso (`caso`, `ok`, `detalle`). Falla si algún caso no pasa.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

import { lastStatementRows } from "@/lib/db/simple-query-result";
import { evaluateSqlTestRows } from "@/lib/db/sql-test-results";

import { connect, errorMessage } from "./connection";

const TESTS_DIR = path.join(process.cwd(), "supabase", "tests");

async function testFiles(args: readonly string[]): Promise<string[]> {
  if (args.length > 0) return args.map((file) => path.resolve(file));
  const names = (await readdir(TESTS_DIR))
    .filter((name) => name.endsWith(".sql"))
    .sort();
  if (names.length === 0)
    throw new Error(`No hay archivos .sql en ${TESTS_DIR}`);
  return names.map((name) => path.join(TESTS_DIR, name));
}

async function main(): Promise<void> {
  const files = await testFiles(process.argv.slice(2));
  const { sql, target } = connect();
  process.stdout.write(`Pruebas SQL en ${target.label}\n`);
  let failures = 0;
  try {
    for (const file of files) {
      const name = path.relative(process.cwd(), file);
      const rows = lastStatementRows(
        await sql.unsafe(await readFile(file, "utf8")),
      );
      const report = evaluateSqlTestRows(rows, name);
      process.stdout.write(
        `\n${name}: ${report.passed.length} de ${report.passed.length + report.failed.length} casos pasan\n`,
      );
      for (const testCase of report.failed)
        process.stdout.write(
          `  ✖ ${testCase.name}${testCase.detail === null ? "" : ` (${testCase.detail})`}\n`,
        );
      failures += report.failed.length;
    }
  } finally {
    await sql.end();
  }
  if (failures > 0) throw new Error(`${failures} casos fallaron`);
  process.stdout.write("\n✔ Todas las pruebas SQL pasan\n");
}

main().catch((error: unknown) => {
  process.stderr.write(`✖ ${errorMessage(error)}\n`);
  process.exitCode = 1;
});
