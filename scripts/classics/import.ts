/**
 * Importa clásicos desde es.wikisource.org según su manifiesto.
 *
 *   pnpm classics:import <slug> [<slug>…]
 *
 * Lee `content/classics/<slug>.manifest.json`, descarga las páginas y escribe
 * `content/classics/<slug>.json` para revisarlo en git antes de cargarlo (spec 0002).
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { format, resolveConfig } from "prettier";

import {
  applyTitleOverrides,
  selectIndexLinks,
  chapterFromPage,
  parseClassicManifest,
  splitPage,
  toClassicBookFile,
  type AssembledChapter,
  type ClassicManifest,
} from "@/lib/classics/classic-book";
import {
  extractIndexLinks,
  extractSegments,
} from "@/lib/classics/wikisource-html";
import { countWords } from "@/lib/domain/books";

import { WikisourceClient } from "./wikisource-client";

const CONTENT_DIR = path.join(process.cwd(), "content", "classics");

function print(message: string): void {
  process.stdout.write(`${message}\n`);
}

async function importClassic(
  client: WikisourceClient,
  manifest: ClassicManifest,
): Promise<void> {
  print(`\n${manifest.title} (${manifest.slug})`);
  const options = { unwrapLines: manifest.unwrapLines };
  const sourcePage = await client.parse(manifest.sourcePage);
  const chapters: AssembledChapter[] = [];
  let discardedBlocks = 0;

  if (manifest.chapters.strategy === "index-links") {
    const plan = manifest.chapters;
    const links = selectIndexLinks(
      extractIndexLinks(sourcePage.html),
      plan.exclude,
    );
    for (const [index, link] of links.entries()) {
      print(`  [${index + 1}/${links.length}] ${link.page}`);
      const page = await client.parse(link.page);
      chapters.push(
        chapterFromPage(
          {
            page: page.page,
            revision: page.revision,
            segments: extractSegments(page.html, options),
          },
          link.label,
          plan.titleFrom,
        ),
      );
    }
  } else {
    const plan = manifest.chapters;
    const pattern = new RegExp(plan.pattern, "u");
    for (const split of plan.pages) {
      print(`  ${split.page}`);
      const page =
        split.page === sourcePage.page
          ? sourcePage
          : await client.parse(split.page);
      const report = splitPage(
        {
          page: page.page,
          revision: page.revision,
          segments: extractSegments(page.html, options),
        },
        split,
        plan.marker,
        pattern,
      );
      chapters.push(...report.chapters);
      discardedBlocks += report.discardedBlocks;
    }
  }

  const file = toClassicBookFile(
    manifest,
    sourcePage.revision,
    applyTitleOverrides(chapters, manifest.titleOverrides),
  );
  const target = path.join(CONTENT_DIR, `${manifest.slug}.json`);
  // Mismo formato que `pnpm format`, para que `pnpm check` pase tras cada importación.
  const prettierOptions = await resolveConfig(target);
  const json = await format(JSON.stringify(file), {
    ...prettierOptions,
    filepath: target,
  });
  await writeFile(target, json, "utf8");

  const words = file.chapters.reduce(
    (total, chapter) => total + countWords(chapter.blocks),
    0,
  );
  print(
    `  → ${file.chapters.length} capítulos, ${words.toLocaleString("es-PE")} palabras`,
  );
  if (discardedBlocks > 0) {
    print(
      `  ⚠ ${discardedBlocks} bloques descartados antes del primer capítulo: revísalos`,
    );
  }
  print(`  Guardado en ${path.relative(process.cwd(), target)}`);
}

async function main(): Promise<void> {
  const slugs = process.argv.slice(2);
  if (slugs.length === 0) {
    throw new Error("Uso: pnpm classics:import <slug> [<slug>…]");
  }
  const client = new WikisourceClient(undefined, print);
  for (const slug of slugs) {
    const raw: unknown = JSON.parse(
      await readFile(path.join(CONTENT_DIR, `${slug}.manifest.json`), "utf8"),
    );
    await importClassic(
      client,
      parseClassicManifest(raw, `${slug}.manifest.json`),
    );
  }
}

main().catch((error: unknown) => {
  process.stderr.write(
    `\n✖ ${error instanceof Error ? error.message : String(error)}\n`,
  );
  process.exitCode = 1;
});
