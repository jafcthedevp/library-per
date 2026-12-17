/**
 * Genera el SQL de carga de clásicos ya importados y revisados.
 *
 *   pnpm classics:sql <slug> [<slug>…]
 *
 * Valida `content/classics/<slug>.json` contra los tipos del dominio y escribe
 * `content/classics/sql/<slug>.sql` (ignorado por git: se regenera desde el JSON).
 * El SQL solo inserta; se ejecuta con el MCP de Supabase o en el SQL Editor. Imprime la
 * huella de los bloques para comprobar que la base guardó exactamente el JSON revisado.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import {
  classicBookToSql,
  fingerprintSource,
  parseClassicBookFile,
} from "@/lib/classics/classic-book";

const CONTENT_DIR = path.join(process.cwd(), "content", "classics");
const SQL_DIR = path.join(CONTENT_DIR, "sql");

async function main(): Promise<void> {
  const slugs = process.argv.slice(2);
  if (slugs.length === 0)
    throw new Error("Uso: pnpm classics:sql <slug> [<slug>…]");
  await mkdir(SQL_DIR, { recursive: true });

  for (const slug of slugs) {
    const raw: unknown = JSON.parse(
      await readFile(path.join(CONTENT_DIR, `${slug}.json`), "utf8"),
    );
    const book = parseClassicBookFile(raw, `${slug}.json`);
    if (book.slug !== slug)
      throw new Error(`${slug}.json: el slug interno es "${book.slug}"`);
    const fingerprint = createHash("md5")
      .update(fingerprintSource(book), "utf8")
      .digest("hex");
    const sql = classicBookToSql(book, fingerprint);
    const target = path.join(SQL_DIR, `${slug}.sql`);
    await writeFile(target, sql, "utf8");
    process.stdout.write(
      `${path.relative(process.cwd(), target)} (${book.chapters.length} capítulos, ${Math.round(Buffer.byteLength(sql) / 1024)} KB)\n` +
        `  Huella esperada: ${fingerprint}\n` +
        `  Verificar tras cargar: select md5(string_agg(c.blocks::text, '|' order by c.number)) ` +
        `from public.chapters c join public.books b on b.id = c.book_id where b.slug = '${book.slug}';\n`,
    );
  }
}

main().catch((error: unknown) => {
  process.stderr.write(
    `✖ ${error instanceof Error ? error.message : String(error)}\n`,
  );
  process.exitCode = 1;
});
