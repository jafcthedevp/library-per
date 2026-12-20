import { describe, expect, it } from "vitest";

import {
  MALFORMED_SAVE_MESSAGE,
  autosaveReducer,
  canSave,
  canStartAction,
  draftErrors,
  editorSource,
  hasUnsavedChanges,
  initialAutosave,
  isDraftValid,
  readSaveChapterInput,
  saveStatusText,
  type AutosaveEvent,
  type AutosaveState,
} from "@/features/studio/chapter-editor-model";
import { CHAPTER_TEXT_MAX_LENGTH } from "@/features/studio/chapter-text-model";

const V1 = "2026-12-19T23:55:56.123456+00:00";
const V2 = "2026-12-19T23:56:10.000001+00:00";
const CHAPTER_ID = "6f1c1f5e-1a2b-4c3d-8e9f-0a1b2c3d4e5f";

function run(events: readonly AutosaveEvent[], from = initialAutosave(V1)) {
  return events.reduce<AutosaveState>(autosaveReducer, from);
}

const edited: AutosaveEvent = { type: "edited", valid: true };
const editedInvalid: AutosaveEvent = { type: "edited", valid: false };
const started: AutosaveEvent = { type: "save-started" };
const saved = (version: string): AutosaveEvent => ({
  type: "save-finished",
  result: { status: "saved", version },
});
const failed: AutosaveEvent = {
  type: "save-finished",
  result: { status: "failed", message: "No se pudo guardar." },
};
const conflict: AutosaveEvent = {
  type: "save-finished",
  result: { status: "conflict", message: "Cambió en otra pestaña." },
};

describe("editorSource", () => {
  const chapter = {
    title: "Capítulo 1",
    blocks: [{ kind: "paragraph", text: "Publicado." }] as const,
  };

  it("sin cambios pendientes abre el capítulo con la versión de su fila", () => {
    expect(editorSource(chapter, V1, null)).toEqual({
      kind: "editable",
      title: "Capítulo 1",
      text: "Publicado.",
      version: V1,
    });
  });

  it("con cambios pendientes abre esos cambios con su versión", () => {
    expect(
      editorSource(chapter, V1, {
        title: "Título nuevo",
        blocks: [
          { kind: "paragraph", text: "Uno." },
          { kind: "scene-break" },
          { kind: "paragraph", text: "Dos." },
        ],
        updatedAt: V2,
      }),
    ).toEqual({
      kind: "editable",
      title: "Título nuevo",
      text: "Uno.\n\n* * *\n\nDos.",
      version: V2,
    });
  });

  it("un capítulo con bloques que el editor no admite no se edita", () => {
    expect(
      editorSource(
        { title: "I", blocks: [{ kind: "heading", text: "I" }] },
        V1,
        null,
      ),
    ).toEqual({ kind: "unsupported" });
  });
});

describe("readSaveChapterInput", () => {
  const valid = {
    chapterId: CHAPTER_ID,
    title: "  Un   título ",
    text: "Uno.\n\n***\n\nDos.",
    version: V1,
  };

  it("valida y pasa el texto a bloques con el título normalizado", () => {
    expect(readSaveChapterInput(valid)).toEqual({
      ok: true,
      chapterId: CHAPTER_ID,
      title: "Un título",
      blocks: [
        { kind: "paragraph", text: "Uno." },
        { kind: "scene-break" },
        { kind: "paragraph", text: "Dos." },
      ],
      version: V1,
    });
  });

  it.each([
    null,
    "texto",
    {},
    { ...valid, chapterId: 5 },
    { ...valid, chapterId: "no-es-uuid" },
    { ...valid, version: "ayer" },
    { ...valid, text: ["Uno."] },
    { chapterId: CHAPTER_ID, title: "T", text: "x" },
  ])("rechaza un envío malformado (%j)", (input) => {
    expect(readSaveChapterInput(input)).toEqual({
      ok: false,
      message: MALFORMED_SAVE_MESSAGE,
    });
  });

  it("devuelve el error de un título vacío", () => {
    expect(readSaveChapterInput({ ...valid, title: "   " })).toEqual({
      ok: false,
      message: "Escribe un título.",
    });
  });

  it("devuelve el error de un texto demasiado largo", () => {
    const result = readSaveChapterInput({
      ...valid,
      text: "a".repeat(CHAPTER_TEXT_MAX_LENGTH + 1),
    });
    expect(result.ok).toBe(false);
    expect(result.ok ? "" : result.message).toMatch(/^El texto admite/u);
  });

  it("un texto vacío se guarda como un capítulo sin bloques", () => {
    expect(readSaveChapterInput({ ...valid, text: "" })).toMatchObject({
      ok: true,
      blocks: [],
    });
  });
});

describe("draftErrors", () => {
  it("sin errores, el borrador es válido", () => {
    const errors = draftErrors("Título", "Texto");
    expect(errors).toEqual({ title: null, text: null });
    expect(isDraftValid(errors)).toBe(true);
  });

  it("marca el título vacío y el texto demasiado largo", () => {
    const errors = draftErrors("", "a".repeat(CHAPTER_TEXT_MAX_LENGTH + 1));
    expect(errors.title).toBe("Escribe un título.");
    expect(errors.text).toMatch(/^El texto admite/u);
    expect(isDraftValid(errors)).toBe(false);
  });
});

describe("autosaveReducer", () => {
  it("empieza guardado, sin nada que enviar", () => {
    const state = initialAutosave(V1);
    expect(state.status).toEqual({ kind: "saved" });
    expect(canSave(state)).toBe(false);
    expect(hasUnsavedChanges(state)).toBe(false);
  });

  it("una edición espera a guardarse y avisa de cambios sin guardar", () => {
    const state = run([edited]);
    expect(state.status).toEqual({ kind: "waiting" });
    expect(canSave(state)).toBe(true);
    expect(hasUnsavedChanges(state)).toBe(true);
  });

  it("guarda y adopta la nueva versión", () => {
    const state = run([edited, started, saved(V2)]);
    expect(state.status).toEqual({ kind: "saved" });
    expect(state.version).toBe(V2);
    expect(hasUnsavedChanges(state)).toBe(false);
  });

  it("lo escrito durante el guardado queda a la espera del siguiente", () => {
    const during = run([edited, started, edited]);
    expect(during.status).toEqual({ kind: "saving" });
    expect(canSave(during)).toBe(false);
    const after = run([saved(V2)], during);
    expect(after.status).toEqual({ kind: "waiting" });
    expect(after.version).toBe(V2);
    expect(canSave(after)).toBe(true);
  });

  it("no empieza un segundo guardado mientras hay uno en curso", () => {
    const state = run([edited, started, edited]);
    expect(run([started], state)).toBe(state);
  });

  it("un campo inválido no se envía hasta corregirlo", () => {
    const invalid = run([editedInvalid]);
    expect(invalid.status).toEqual({ kind: "invalid" });
    expect(canSave(invalid)).toBe(false);
    expect(run([started], invalid)).toBe(invalid);
    expect(run([edited], invalid).status).toEqual({ kind: "waiting" });
  });

  it("si se invalida durante el guardado, al terminar pide corregir", () => {
    const state = run([edited, started, editedInvalid, saved(V2)]);
    expect(state.status).toEqual({ kind: "invalid" });
  });

  it("un fallo se puede reintentar con lo último escrito", () => {
    const failedState = run([edited, started, failed]);
    expect(failedState.status).toEqual({
      kind: "failed",
      message: "No se pudo guardar.",
    });
    expect(canSave(failedState)).toBe(true);
    expect(failedState.version).toBe(V1);
    const retried = run([started, saved(V2)], failedState);
    expect(retried.status).toEqual({ kind: "saved" });
  });

  it("tras un fallo, una nueva edición vuelve a esperar para guardar", () => {
    expect(run([edited, started, failed, edited]).status).toEqual({
      kind: "waiting",
    });
  });

  it("un conflicto detiene el guardado para siempre", () => {
    const state = run([edited, started, conflict]);
    expect(state.status).toEqual({
      kind: "conflict",
      message: "Cambió en otra pestaña.",
    });
    expect(canSave(state)).toBe(false);
    expect(run([edited, started, saved(V2)], state)).toBe(state);
    expect(hasUnsavedChanges(state)).toBe(true);
  });

  it("ignora un resultado si no había guardado en curso", () => {
    const state = run([edited]);
    expect(run([saved(V2)], state)).toBe(state);
  });
});

describe("autosaveReducer: publicar, descartar y borrar", () => {
  const busy: AutosaveEvent = { type: "action-started", label: "Publicando…" };
  const synced = (version: string): AutosaveEvent => ({
    type: "action-finished",
    outcome: { kind: "synced", version },
  });

  it("se puede empezar sin guardado en curso, aunque haya cambios sin guardar", () => {
    expect(canStartAction(initialAutosave(V1))).toBe(true);
    expect(canStartAction(run([edited]))).toBe(true);
    expect(canStartAction(run([edited, started]))).toBe(false);
    expect(canStartAction(run([edited, started, conflict]))).toBe(false);
  });

  it("mientras corre, el guardado automático espera y el indicador lo dice", () => {
    const state = run([edited, busy]);
    expect(state.status).toEqual({ kind: "busy", label: "Publicando…" });
    expect(canSave(state)).toBe(false);
    expect(canStartAction(state)).toBe(false);
    expect(run([started], state)).toBe(state);
    expect(run([busy], state)).toBe(state);
    expect(saveStatusText(state.status)).toBe("Publicando…");
  });

  it("no empieza con un guardado en curso", () => {
    const saving = run([edited, started]);
    expect(run([busy], saving)).toBe(saving);
  });

  it("al publicar queda todo guardado con la versión nueva", () => {
    const state = run([edited, busy, synced(V2)]);
    expect(state.status).toEqual({ kind: "saved" });
    expect(state.version).toBe(V2);
    expect(hasUnsavedChanges(state)).toBe(false);
  });

  it("si no cambió nada, vuelve a esperar para guardar lo pendiente", () => {
    const state = run([
      edited,
      busy,
      { type: "action-finished", outcome: { kind: "unchanged" } },
    ]);
    expect(state.status).toEqual({ kind: "waiting" });
    expect(state.version).toBe(V1);
  });

  it("un conflicto al publicar detiene el guardado", () => {
    const state = run([
      edited,
      busy,
      {
        type: "action-finished",
        outcome: { kind: "conflict", message: "Cambió en otra pestaña." },
      },
    ]);
    expect(state.status).toEqual({
      kind: "conflict",
      message: "Cambió en otra pestaña.",
    });
  });

  it("ignora el final de una acción que no empezó", () => {
    const state = run([edited]);
    expect(run([synced(V2)], state)).toBe(state);
  });
});

describe("saveStatusText", () => {
  it.each([
    [{ kind: "saved" } as const, "Guardado"],
    [{ kind: "waiting" } as const, "Sin guardar"],
    [{ kind: "saving" } as const, "Guardando…"],
    [{ kind: "invalid" } as const, "Sin guardar: revisa los campos marcados."],
    [
      { kind: "failed", message: "No se pudo guardar." } as const,
      "No se pudo guardar.",
    ],
    [{ kind: "conflict", message: "Cambió." } as const, "Cambió."],
    [{ kind: "busy", label: "Borrando…" } as const, "Borrando…"],
  ])("%j → %s", (status, text) => {
    expect(saveStatusText(status)).toBe(text);
  });
});
