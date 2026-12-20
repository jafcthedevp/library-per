import { describe, expect, it } from "vitest";

import {
  chapterActionsOffer,
  readChapterRef,
} from "@/features/studio/chapter-actions-model";
import { MALFORMED_SAVE_MESSAGE } from "@/features/studio/chapter-editor-model";

const CHAPTER_ID = "6f1c1f5e-1a2b-4c3d-8e9f-0a1b2c3d4e5f";
const V1 = "2026-12-19T23:55:56.123456+00:00";

describe("readChapterRef", () => {
  it("acepta un capítulo y una versión bien formados", () => {
    expect(readChapterRef({ chapterId: CHAPTER_ID, version: V1 })).toEqual({
      ok: true,
      chapterId: CHAPTER_ID,
      version: V1,
    });
  });

  it.each([
    null,
    "texto",
    { chapterId: CHAPTER_ID },
    { version: V1 },
    { chapterId: "no-es-uuid", version: V1 },
    { chapterId: CHAPTER_ID, version: "ayer" },
    { chapterId: CHAPTER_ID, version: 5 },
  ])("rechaza %j", (input) => {
    expect(readChapterRef(input)).toEqual({
      ok: false,
      message: MALFORMED_SAVE_MESSAGE,
    });
  });
});

describe("chapterActionsOffer", () => {
  const base = {
    number: 3,
    isLast: true,
    hasPendingChanges: false,
    hasUnsavedChanges: false,
  };

  it("un borrador se publica y, si es el último, se borra", () => {
    expect(chapterActionsOffer({ ...base, status: "borrador" })).toEqual({
      publish: "chapter",
      discard: false,
      remove: true,
    });
  });

  it("un borrador que no es el último no se borra", () => {
    expect(
      chapterActionsOffer({ ...base, status: "borrador", isLast: false }),
    ).toMatchObject({ remove: false });
  });

  it("el capítulo 1 no se borra aunque sea el último", () => {
    expect(
      chapterActionsOffer({ ...base, status: "borrador", number: 1 }),
    ).toMatchObject({ remove: false });
  });

  it("un publicado sin cambios no ofrece nada", () => {
    expect(chapterActionsOffer({ ...base, status: "publicado" })).toEqual({
      publish: null,
      discard: false,
      remove: false,
    });
  });

  it("un publicado con cambios guardados se publica o se descarta", () => {
    expect(
      chapterActionsOffer({
        ...base,
        status: "publicado",
        hasPendingChanges: true,
      }),
    ).toEqual({ publish: "changes", discard: true, remove: false });
  });

  it("con cambios aún sin guardar ya se pueden publicar, pero no descartar", () => {
    expect(
      chapterActionsOffer({
        ...base,
        status: "publicado",
        hasUnsavedChanges: true,
      }),
    ).toEqual({ publish: "changes", discard: false, remove: false });
  });
});
