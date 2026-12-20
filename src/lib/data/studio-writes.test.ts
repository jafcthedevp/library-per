import { describe, expect, it } from "vitest";

import { chapterBlocksToJson } from "@/lib/data/studio-writes";
import { parseChapterBlocks } from "@/lib/domain/chapter-blocks";
import type { ChapterBlock } from "@/lib/domain/types";

describe("chapterBlocksToJson", () => {
  it("una lista vacía es un arreglo vacío", () => {
    expect(chapterBlocksToJson([])).toEqual([]);
  });

  it("guarda cada tipo de bloque con las claves que lee parseChapterBlocks", () => {
    const blocks: ChapterBlock[] = [
      { kind: "heading", text: "I" },
      { kind: "paragraph", text: "—Hola —dijo." },
      { kind: "scene-break" },
      { kind: "verse", lines: ["Primer verso", "Segundo verso"] },
      {
        kind: "quote",
        quoteId: "6f1c1f5e-1a2b-4c3d-8e9f-0a1b2c3d4e5f",
        text: "Un fragmento.",
      },
    ];
    const json = chapterBlocksToJson(blocks);
    expect(json).toEqual([
      { kind: "heading", text: "I" },
      { kind: "paragraph", text: "—Hola —dijo." },
      { kind: "scene-break" },
      { kind: "verse", lines: ["Primer verso", "Segundo verso"] },
      {
        kind: "quote",
        quoteId: "6f1c1f5e-1a2b-4c3d-8e9f-0a1b2c3d4e5f",
        text: "Un fragmento.",
      },
    ]);
    expect(parseChapterBlocks(json)).toEqual(blocks);
  });
});
