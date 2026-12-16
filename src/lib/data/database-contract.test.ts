import { describe, expect, it } from "vitest";

import { Constants } from "@/lib/data/database.types";
import type { BookStatus, ChapterStatus, ShelfId } from "@/lib/domain/types";
import { REACTION_KINDS } from "@/lib/domain/types";

// Si una migración cambia un enum y el dominio no (o al revés), esto falla.
const BOOK_STATUSES = [
  "en-curso",
  "completo",
] as const satisfies readonly BookStatus[];
const CHAPTER_STATUSES = [
  "publicado",
  "borrador",
] as const satisfies readonly ChapterStatus[];
const SHELVES = ["mine", "classics"] as const satisfies readonly ShelfId[];

describe("contrato entre la base de datos y el dominio", () => {
  it("las reacciones coinciden", () => {
    expect([...Constants.public.Enums.reaction_kind]).toEqual([
      ...REACTION_KINDS,
    ]);
  });

  it("los estados de libro coinciden", () => {
    expect([...Constants.public.Enums.book_status]).toEqual([...BOOK_STATUSES]);
  });

  it("los estados de capítulo coinciden", () => {
    expect([...Constants.public.Enums.chapter_status]).toEqual([
      ...CHAPTER_STATUSES,
    ]);
  });

  it("los estantes coinciden", () => {
    expect([...Constants.public.Enums.shelf]).toEqual([...SHELVES]);
  });
});
