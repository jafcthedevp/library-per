"use client";

import {
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { cn } from "@/lib/cn";
import {
  countWords,
  estimateReadingMinutes,
  pluralize,
} from "@/lib/domain/books";
import {
  SAVE_DELAY_MS,
  autosaveReducer,
  canSave,
  draftErrors,
  hasUnsavedChanges,
  initialAutosave,
  isDraftValid,
  saveStatusText,
  type SaveChapterInput,
  type SaveChapterResult,
} from "@/features/studio/chapter-editor-model";
import {
  hasFormattingMarks,
  insertDialogueDash,
  insertSceneBreak,
  textToBlocks,
  type TextEdit,
} from "@/features/studio/chapter-text-model";
import { STUDIO_MESSAGES } from "@/features/studio/studio-errors";

const PENDING_TITLE = "Disponible pronto";

export const FORMATTING_MARKS_WARNING =
  "El texto tiene marcas de formato que el lector mostrará tal cual.";

/**
 * Editor de un capítulo (spec 0004, "Editor"): título y texto simple, guardado automático
 * 1 s después de la última tecla, "Diálogo" y "Separador de escena". Si otra pestaña
 * cambió el capítulo, deja de guardar y los campos pasan a solo lectura (el texto se
 * puede copiar). `children` va entre el título y el texto (la barra de Claude, aún
 * deshabilitada).
 */
export function ChapterEditor({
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
  children?: ReactNode;
}) {
  const [title, setTitle] = useState(initialTitle);
  const [text, setText] = useState(initialText);
  const [autosave, dispatch] = useReducer(
    autosaveReducer,
    initialVersion,
    initialAutosave,
  );
  const textRef = useRef<HTMLTextAreaElement>(null);
  const pendingCursor = useRef<number | null>(null);
  const inFlight = useRef(false);
  const ids = useId();

  const errors = draftErrors(title, text);
  const words = useMemo(() => countWords(textToBlocks(text)), [text]);
  const formattingMarks = useMemo(() => hasFormattingMarks(text), [text]);
  const status = autosave.status;
  const locked = status.kind === "conflict";
  const unsaved = hasUnsavedChanges(autosave);

  async function sendSave() {
    if (inFlight.current || !canSave(autosave)) return;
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

  // Tras una inserción, el foco vuelve al texto con el cursor detrás de lo insertado.
  useLayoutEffect(() => {
    const area = textRef.current;
    const cursor = pendingCursor.current;
    if (area === null || cursor === null) return;
    pendingCursor.current = null;
    area.focus();
    area.setSelectionRange(cursor, cursor);
  }, [text]);

  function changeTitle(value: string) {
    setTitle(value);
    dispatch({ type: "edited", valid: isDraftValid(draftErrors(value, text)) });
  }

  function changeText(value: string) {
    setText(value);
    dispatch({
      type: "edited",
      valid: isDraftValid(draftErrors(title, value)),
    });
  }

  function insert(edit: (text: string, cursor: number) => TextEdit) {
    const area = textRef.current;
    if (area === null) return;
    const result = edit(text, area.selectionStart);
    if (result.text === text) {
      area.focus();
      area.setSelectionRange(result.cursor, result.cursor);
      return;
    }
    pendingCursor.current = result.cursor;
    changeText(result.text);
  }

  const titleId = `${ids}-titulo`;
  const titleErrorId = `${ids}-titulo-error`;
  const textId = `${ids}-texto`;
  const textErrorId = `${ids}-texto-error`;
  const marksId = `${ids}-marcas`;
  const textDescription = [
    errors.text === null ? null : textErrorId,
    formattingMarks ? marksId : null,
  ]
    .filter((id) => id !== null)
    .join(" ");

  return (
    <>
      <div
        role="toolbar"
        aria-label="Formato"
        className="flex flex-wrap gap-1 border-b border-sand-subtle px-3 py-2"
      >
        <ToolbarButton label="Negrita" className="w-11 font-bold" disabled>
          B
        </ToolbarButton>
        <ToolbarButton
          label="Cursiva"
          className="w-11 font-serif italic"
          disabled
        >
          I
        </ToolbarButton>
        <ToolbarButton
          className="px-3"
          disabled={locked}
          onClick={() => insert(insertDialogueDash)}
        >
          Diálogo
        </ToolbarButton>
        <ToolbarButton
          className="px-3"
          disabled={locked}
          onClick={() => insert(insertSceneBreak)}
        >
          Separador de escena
        </ToolbarButton>
      </div>
      <div className="mx-auto box-border flex w-full max-w-[760px] flex-1 flex-col px-6 py-10 sm:px-14">
        <label htmlFor={titleId} className="mb-1.5 text-[13px] text-ink-muted">
          Título del capítulo
        </label>
        <input
          id={titleId}
          type="text"
          value={title}
          readOnly={locked}
          onChange={(event) => changeTitle(event.target.value)}
          aria-invalid={errors.title !== null}
          aria-describedby={errors.title === null ? undefined : titleErrorId}
          className="w-full rounded-lg border-0 bg-transparent font-serif text-[38px] leading-[1.15] font-normal text-ink outline-offset-4"
        />
        {errors.title !== null && (
          <p id={titleErrorId} className="mt-1 text-[13px] text-rose-ink-deep">
            {errors.title}
          </p>
        )}
        <div className="mt-7">{children}</div>
        <label htmlFor={textId} className="mb-1.5 text-[13px] text-ink-muted">
          Texto del capítulo
        </label>
        <textarea
          ref={textRef}
          id={textId}
          value={text}
          readOnly={locked}
          onChange={(event) => changeText(event.target.value)}
          aria-invalid={errors.text !== null}
          aria-describedby={
            textDescription === "" ? undefined : textDescription
          }
          placeholder="Empieza a escribir…"
          className="field-sizing-content min-h-[50vh] w-full resize-none rounded-lg border-0 bg-transparent font-serif text-[19px] leading-[1.7] text-ink outline-offset-4 placeholder:text-ink-muted"
        />
        {errors.text !== null && (
          <p id={textErrorId} className="mt-1 text-[13px] text-rose-ink-deep">
            {errors.text}
          </p>
        )}
        {formattingMarks && (
          <p
            id={marksId}
            className="mt-3 rounded-[10px] bg-amber-wash px-3 py-2 text-[13px] text-amber-ink"
          >
            {FORMATTING_MARKS_WARNING}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-sand-subtle px-6 py-1.5 text-[13px] text-ink-muted">
        <p>
          {pluralize(words, "palabra", "palabras")} ·{" "}
          {estimateReadingMinutes(words)} min de lectura
        </p>
        <div className="flex min-h-11 items-center gap-2">
          <p
            role="status"
            className={cn(
              (status.kind === "failed" || status.kind === "conflict") &&
                "text-rose-ink-deep",
            )}
          >
            {saveStatusText(status)}
          </p>
          {status.kind === "failed" && (
            <button
              type="button"
              onClick={() => void sendSave()}
              className="min-h-11 rounded-[10px] border border-sand-border bg-white px-3 text-[13px] font-medium text-ink"
            >
              Reintentar
            </button>
          )}
        </div>
      </div>
    </>
  );
}

function ToolbarButton({
  label,
  className,
  disabled,
  onClick,
  children,
}: {
  label?: string;
  className: string;
  disabled: boolean;
  onClick?: () => void;
  children: string;
}) {
  const pending = onClick === undefined;
  return (
    <button
      type="button"
      disabled={disabled}
      title={pending ? PENDING_TITLE : undefined}
      aria-label={label}
      onClick={onClick}
      className={cn(
        "h-11 rounded-lg border-0 bg-transparent text-sm text-ink disabled:cursor-not-allowed disabled:opacity-60",
        className,
      )}
    >
      {children}
    </button>
  );
}
