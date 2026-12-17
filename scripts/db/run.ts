/**
 * Ejecuta un archivo SQL contra la base de Supabase.
 *
 *   pnpm db:run <archivo.sql>
 *
 * El archivo se envía tal cual, en una sola conexión (protocolo simple, varias
 * sentencias). Si una sentencia falla, Postgres descarta el resto y la transacción
 * abierta se revierte al cerrar la conexión. Imprime las filas de la última sentencia.
 * Ver docs/specs/0002-modelo-de-datos.md (Herramientas de base de datos).
 */
import { readFile } from "node:fs/promises";
import path from "node:path";

import { lastStatementRows } from "@/lib/db/simple-query-result";

import { connect, errorMessage } from "./connection";

async function main(): Promise<void> {
  const [file, ...rest] = process.argv.slice(2);
  if (file === undefined || rest.length > 0 || !file.endsWith(".sql"))
    throw new Error("Uso: pnpm db:run <archivo.sql>");

  const text = await readFile(path.resolve(file), "utf8");
  const { sql, target } = connect();
  process.stdout.write(
    `Ejecutando ${file} (${Math.round(Buffer.byteLength(text) / 1024)} KB) en ${target.label}\n`,
  );
  try {
    const rows = lastStatementRows(await sql.unsafe(text));
    if (rows.length > 0)
      process.stdout.write(`${JSON.stringify(rows, null, 2)}\n`);
    process.stdout.write("✔ Terminado sin errores\n");
  } finally {
    await sql.end();
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`✖ ${errorMessage(error)}\n`);
  process.exitCode = 1;
});
