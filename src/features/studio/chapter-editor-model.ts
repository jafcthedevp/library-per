/**
 * Lógica del editor del Estudio (spec 0004, "Editor" y "¿Cuándo se guarda?"): qué texto
 * abre, qué envía al guardar y el estado del guardado automático. Sin React: el
 * componente solo conecta este estado con el reloj y la Server Action.
 */
import { isTimestamp, isUuid } from "@/lib/domain/identifiers";
import type { ChapterBlock, PendingChapterChanges } from "@/lib/domain/types";
import {
  blocksToText,
  validateChapterText,
  validateChapterTitle,
  type EditableBlock,
} from "@/features/studio/chapter-text-model";

/** Espera desde la última tecla hasta guardar. */
export const SAVE_DELAY_MS = 1000;

/** El aviso en lugar del editor cuando el capítulo tiene bloques que no admite. */
export const UNSUPPORTED_CHAPTER_NOTICE =
  "Este capítulo tiene bloques que el editor aún no admite.";

/** Lo que abre el editor, o el aviso de que no puede representar el capítulo. */
export type EditorSource =
  | { kind: "editable"; title: string; text: string; version: string }
  | { kind: "unsupported" };

/**
 * Un capítulo publicado con cambios sin publicar abre esos cambios (con su versión); si
 * no, el propio capítulo con la versión de su fila.
 */
export function editorSource(
  chapter: { title: string; blocks: readonly ChapterBlock[] },
  updatedAt: string,
  pending: PendingChapterChanges | null,
): EditorSource {
  const shown = pending ?? chapter;
  const text = blocksToText(shown.blocks);
  if (text === null) return { kind: "unsupported" };
  return {
    kind: "editable",
    title: shown.title,
    text,
    version: pending?.updatedAt ?? updatedAt,
  };
}

/** Lo que el editor envía a la Server Action, que lo vuelve a validar entero. */
export interface SaveChapterInput {
  chapterId: string;
  title: string;
  text: string;
  /** Versión que vio el editor de la fila que edita. */
  version: string;
}

export type SaveChapterResult =
  | { status: "saved"; version: string }
  | { status: "conflict"; message: string }
  | { status: "failed"; message: string };

/** El mensaje de un envío malformado (no lo produce el editor). */
export const MALFORMED_SAVE_MESSAGE = "No se pudo guardar.";

export type ParsedSaveChapterInput =
  | {
      ok: true;
      chapterId: string;
      title: string;
      blocks: EditableBlock[];
      version: string;
    }
  | { ok: false; message: string };

/** Valida en el servidor lo que llega del editor y lo pasa a bloques. */
export function readSaveChapterInput(value: unknown): ParsedSaveChapterInput {
  if (
    typeof value !== "object" ||
    value === null ||
    !("chapterId" in value) ||
    !("title" in value) ||
    !("text" in value) ||
    !("version" in value)
  ) {
    return { ok: false, message: MALFORMED_SAVE_MESSAGE };
  }
  const { chapterId, title, text, version } = value;
  if (
    typeof chapterId !== "string" ||
    typeof title !== "string" ||
    typeof text !== "string" ||
    typeof version !== "string" ||
    !isUuid(chapterId) ||
    !isTimestamp(version)
  ) {
    return { ok: false, message: MALFORMED_SAVE_MESSAGE };
  }
  const validTitle = validateChapterTitle(title);
  if (!validTitle.ok) return { ok: false, message: validTitle.error };
  const validText = validateChapterText(text);
  if (!validText.ok) return { ok: false, message: validText.error };
  return {
    ok: true,
    chapterId,
    title: validTitle.title,
    blocks: validText.blocks,
    version,
  };
}

/** Errores de los campos del editor; `null` si el campo está bien. */
export interface DraftErrors {
  title: string | null;
  text: string | null;
}

export function draftErrors(title: string, text: string): DraftErrors {
  const validTitle = validateChapterTitle(title);
  const validText = validateChapterText(text);
  return {
    title: validTitle.ok ? null : validTitle.error,
    text: validText.ok ? null : validText.error,
  };
}

export function isDraftValid(errors: DraftErrors): boolean {
  return errors.title === null && errors.text === null;
}

export type SaveStatus =
  /** Lo escrito está guardado. */
  | { kind: "saved" }
  /** Hay cambios; se guardan al pasar `SAVE_DELAY_MS` sin escribir. */
  | { kind: "waiting" }
  | { kind: "saving" }
  /** Hay cambios, pero un campo no es válido: no se envían hasta corregirlo. */
  | { kind: "invalid" }
  /** El último guardado falló; se puede reintentar. */
  | { kind: "failed"; message: string }
  /** Otra pestaña cambió el capítulo: el editor ya no guarda. */
  | { kind: "conflict"; message: string }
  /** Publicando, descartando o borrando: el guardado automático espera. */
  | { kind: "busy"; label: string };

export interface AutosaveState {
  status: SaveStatus;
  /** Versión de la fila que se edita, la que se envía en el próximo guardado. */
  version: string;
  /** Cuántos cambios hubo (crece con cada edición). */
  revision: number;
  /** Último cambio que quedó guardado. */
  savedRevision: number;
  /** Cambio que se está guardando, o `null`. */
  savingRevision: number | null;
  /** ¿Son válidos los campos tal como están ahora? */
  valid: boolean;
}

/** Cómo terminó publicar, descartar o borrar, visto desde el guardado. */
export type ChapterActionOutcome =
  /** La base tiene exactamente lo que muestra el editor, con esta versión. */
  | { kind: "synced"; version: string }
  /** No cambió nada: el editor sigue como estaba. */
  | { kind: "unchanged" }
  | { kind: "conflict"; message: string };

export type AutosaveEvent =
  | { type: "edited"; valid: boolean }
  | { type: "save-started" }
  | { type: "save-finished"; result: SaveChapterResult }
  | { type: "action-started"; label: string }
  | { type: "action-finished"; outcome: ChapterActionOutcome };

export function initialAutosave(version: string): AutosaveState {
  return {
    status: { kind: "saved" },
    version,
    revision: 0,
    savedRevision: 0,
    savingRevision: null,
    valid: true,
  };
}

/** Estado sin guardado en curso: guardado, a la espera o con campos que corregir. */
function idleStatus(
  revision: number,
  savedRevision: number,
  valid: boolean,
): SaveStatus {
  if (revision === savedRevision) return { kind: "saved" };
  return valid ? { kind: "waiting" } : { kind: "invalid" };
}

export function autosaveReducer(
  state: AutosaveState,
  event: AutosaveEvent,
): AutosaveState {
  if (state.status.kind === "conflict") return state;
  switch (event.type) {
    case "edited": {
      const revision = state.revision + 1;
      return {
        ...state,
        revision,
        valid: event.valid,
        status:
          state.status.kind === "saving" || state.status.kind === "busy"
            ? state.status
            : idleStatus(revision, state.savedRevision, event.valid),
      };
    }
    case "save-started":
      if (!canSave(state)) return state;
      return {
        ...state,
        savingRevision: state.revision,
        status: { kind: "saving" },
      };
    case "save-finished": {
      if (state.savingRevision === null) return state;
      const { result } = event;
      switch (result.status) {
        case "saved": {
          const savedRevision = state.savingRevision;
          return {
            ...state,
            version: result.version,
            savedRevision,
            savingRevision: null,
            status: idleStatus(state.revision, savedRevision, state.valid),
          };
        }
        case "conflict":
          return {
            ...state,
            savingRevision: null,
            status: { kind: "conflict", message: result.message },
          };
        case "failed":
          return {
            ...state,
            savingRevision: null,
            status: { kind: "failed", message: result.message },
          };
      }
    }
    case "action-started":
      if (!canStartAction(state)) return state;
      return { ...state, status: { kind: "busy", label: event.label } };
    case "action-finished": {
      if (state.status.kind !== "busy") return state;
      const { outcome } = event;
      switch (outcome.kind) {
        case "synced":
          return {
            ...state,
            version: outcome.version,
            savedRevision: state.revision,
            valid: true,
            status: { kind: "saved" },
          };
        case "unchanged":
          return {
            ...state,
            status: idleStatus(
              state.revision,
              state.savedRevision,
              state.valid,
            ),
          };
        case "conflict":
          return {
            ...state,
            status: { kind: "conflict", message: outcome.message },
          };
      }
    }
  }
}

/** ¿Se puede publicar, descartar o borrar ahora? (sin guardado en curso ni conflicto). */
export function canStartAction(state: AutosaveState): boolean {
  return (
    state.savingRevision === null &&
    state.status.kind !== "conflict" &&
    state.status.kind !== "busy"
  );
}

/** ¿Se puede enviar un guardado ahora? (también "Reintentar"). */
export function canSave(state: AutosaveState): boolean {
  return (
    state.valid &&
    state.savingRevision === null &&
    state.revision !== state.savedRevision &&
    state.status.kind !== "conflict" &&
    state.status.kind !== "busy"
  );
}

/** ¿Hay algo escrito que no está guardado? (el navegador pregunta antes de salir). */
export function hasUnsavedChanges(state: AutosaveState): boolean {
  return state.revision !== state.savedRevision;
}

/** Lo que dice el indicador del guardado. */
export function saveStatusText(status: SaveStatus): string {
  switch (status.kind) {
    case "saved":
      return "Guardado";
    case "waiting":
      return "Sin guardar";
    case "saving":
      return "Guardando…";
    case "invalid":
      return "Sin guardar: revisa los campos marcados.";
    case "failed":
    case "conflict":
      return status.message;
    case "busy":
      return status.label;
  }
}
