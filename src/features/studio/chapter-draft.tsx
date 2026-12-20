"use client";

import {
  createContext,
  use,
  useEffect,
  useEffectEvent,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { countWords } from "@/lib/domain/books";
import {
  SAVE_DELAY_MS,
  autosaveReducer,
  canSave,
  canStartAction,
  draftErrors,
  hasUnsavedChanges,
  initialAutosave,
  isDraftValid,
  type AutosaveState,
  type ChapterActionOutcome,
  type DraftErrors,
  type SaveChapterInput,
  type SaveChapterResult,
} from "@/features/studio/chapter-editor-model";
import { textToBlocks } from "@/features/studio/chapter-text-model";
import { STUDIO_MESSAGES } from "@/features/studio/studio-errors";

/** Lo que envían publicar, descartar y borrar: lo que muestra el editor y su versión. */
export type DraftSnapshot = SaveChapterInput;

/** Selección del texto en el editor (posiciones en `text`). */
export interface TextSelection {
  start: number;
  end: number;
}

export interface ChapterDraft {
  title: string;
  text: string;
  /** Lo último seleccionado en el texto; lo usa "Usar la selección" de los Quotes. */
  selection: TextSelection;
  errors: DraftErrors;
  /** Palabras del texto, con la misma regla que la base. */
  words: number;
  autosave: AutosaveState;
  changeTitle: (value: string) => void;
  changeText: (value: string) => void;
  changeSelection: (selection: TextSelection) => void;
  /** "Reintentar": envía ya lo último escrito. */
  retrySave: () => void;
  /**
   * Empieza a publicar, descartar o borrar: pausa el guardado automático y devuelve lo
   * que hay que enviar, o `null` si ahora no se puede (guardado en curso o conflicto).
   */
  beginAction: (label: string) => DraftSnapshot | null;
  /** Termina la acción; `reset` reemplaza el título y el texto (al descartar). */
  finishAction: (
    outcome: ChapterActionOutcome,
    reset?: { title: string; text: string },
  ) => void;
}

const ChapterDraftContext = createContext<ChapterDraft | null>(null);

/** El borrador del capítulo abierto; solo dentro de `ChapterDraftProvider`. */
export function useChapterDraft(): ChapterDraft {
  const draft = use(ChapterDraftContext);
  if (draft === null) {
    throw new Error("useChapterDraft necesita un ChapterDraftProvider");
  }
  return draft;
}

/**
 * Estado del capítulo que se edita (spec 0004, bloques 3 y 4): el título y el texto, el
 * guardado automático 1 s después de la última tecla y la pausa mientras se publica,
 * descarta o borra. Lo comparten el editor y las acciones de la cabecera. Se monta con
 * `key` del capítulo: al cambiar de capítulo empieza de cero.
 */
export function ChapterDraftProvider({
  chapterId,
  initialTitle,
  initialText,
  initialVersion,
  save,
  children,
}: {
  chapterId: string;
  initialTitle: string;
  initialText: string;
  initialVersion: string;
  save: (input: SaveChapterInput) => Promise<SaveChapterResult>;
  children: ReactNode;
}) {
  const [title, setTitle] = useState(initialTitle);
  const [text, setText] = useState(initialText);
  const [selection, setSelection] = useState<TextSelection>({
    start: 0,
    end: 0,
  });
  const [autosave, dispatch] = useReducer(
    autosaveReducer,
    initialVersion,
    initialAutosave,
  );
  const inFlight = useRef(false);
  // Una acción en curso; el estado "busy" llega en el siguiente render y el temporizador
  // podría dispararse antes.
  const actionRunning = useRef(false);

  const errors = draftErrors(title, text);
  const words = useMemo(() => countWords(textToBlocks(text)), [text]);
  const status = autosave.status;
  const unsaved = hasUnsavedChanges(autosave);

  async function sendSave() {
    if (inFlight.current || actionRunning.current || !canSave(autosave)) {
      return;
    }
    inFlight.current = true;
    dispatch({ type: "save-started" });
    let result: SaveChapterResult;
    try {
      result = await save({
        chapterId,
        title,
        text,
        version: autosave.version,
      });
    } catch {
      // Sin red o el servidor no respondió: el indicador ofrece reintentar.
      result = {
        status: "failed",
        message: STUDIO_MESSAGES.unknown["save-chapter"],
      };
    }
    inFlight.current = false;
    dispatch({ type: "save-finished", result });
  }

  const onSaveDue = useEffectEvent(() => {
    void sendSave();
  });

  useEffect(() => {
    if (status.kind !== "waiting") return;
    const timer = setTimeout(onSaveDue, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [status.kind, autosave.revision]);

  // Al ir a otro capítulo, lo que esperaba su segundo se guarda antes de desmontar.
  const onLeave = useEffectEvent(() => {
    if (status.kind === "waiting") void sendSave();
  });
  useEffect(() => () => onLeave(), []);

  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  const draft: ChapterDraft = {
    title,
    text,
    selection,
    errors,
    words,
    autosave,
    changeSelection(next) {
      if (next.start === selection.start && next.end === selection.end) return;
      setSelection(next);
    },
    changeTitle(value) {
      setTitle(value);
      dispatch({
        type: "edited",
        valid: isDraftValid(draftErrors(value, text)),
      });
    },
    changeText(value) {
      setText(value);
      dispatch({
        type: "edited",
        valid: isDraftValid(draftErrors(title, value)),
      });
    },
    retrySave() {
      void sendSave();
    },
    beginAction(label) {
      if (
        inFlight.current ||
        actionRunning.current ||
        !canStartAction(autosave)
      ) {
        return null;
      }
      actionRunning.current = true;
      dispatch({ type: "action-started", label });
      return { chapterId, title, text, version: autosave.version };
    },
    finishAction(outcome, reset) {
      actionRunning.current = false;
      if (reset !== undefined) {
        setTitle(reset.title);
        setText(reset.text);
      }
      dispatch({ type: "action-finished", outcome });
    },
  };

  return <ChapterDraftContext value={draft}>{children}</ChapterDraftContext>;
}
