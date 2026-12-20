import type { ChapterBlock } from "@/lib/domain/types";

/** Error de validación con la ruta exacta del dato inválido (p. ej. `blocks[3].lines[0]`). */
export class ChapterBlocksError extends Error {
  constructor(
    readonly path: string,
    reason: string,
  ) {
    super(`${path}: ${reason}`);
    this.name = "ChapterBlocksError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown, path: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new ChapterBlocksError(path, "se esperaba un texto no vacío");
  }
  return value;
}

function parseBlock(value: unknown, path: string): ChapterBlock {
  if (!isRecord(value)) {
    throw new ChapterBlocksError(path, "se esperaba un objeto");
  }

  switch (value.kind) {
    case "paragraph":
      return {
        kind: "paragraph",
        text: nonEmptyString(value.text, `${path}.text`),
      };
    case "heading":
      return {
        kind: "heading",
        text: nonEmptyString(value.text, `${path}.text`),
      };
    case "quote":
      return {
        kind: "quote",
        quoteId: nonEmptyString(value.quoteId, `${path}.quoteId`),
        text: nonEmptyString(value.text, `${path}.text`),
      };
    case "verse": {
      const lines = value.lines;
      if (!Array.isArray(lines) || lines.length === 0) {
        throw new ChapterBlocksError(
          `${path}.lines`,
          "se esperaba al menos un verso",
        );
      }
      return {
        kind: "verse",
        lines: lines.map((line: unknown, index) =>
          nonEmptyString(line, `${path}.lines[${index}]`),
        ),
      };
    }
    case "scene-break":
      return { kind: "scene-break" };
    default:
      throw new ChapterBlocksError(
        `${path}.kind`,
        `tipo de bloque desconocido: ${JSON.stringify(value.kind)}`,
      );
  }
}

/**
 * Valida un valor externo (jsonb de Supabase, JSON de un clásico importado) y lo convierte
 * en bloques del dominio. Lanza `ChapterBlocksError` en vez de devolver datos a medias.
 */
export function parseChapterBlocks(
  value: unknown,
  path = "blocks",
): ChapterBlock[] {
  if (!Array.isArray(value)) {
    throw new ChapterBlocksError(path, "se esperaba una lista de bloques");
  }
  return value.map((block: unknown, index) =>
    parseBlock(block, `${path}[${index}]`),
  );
}
