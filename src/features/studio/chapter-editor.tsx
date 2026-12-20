"use client";

import { useId, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";

import { cn } from "@/lib/cn";
import { estimateReadingMinutes, pluralize } from "@/lib/domain/books";
import { useChapterDraft } from "@/features/studio/chapter-draft";
import { saveStatusText } from "@/features/studio/chapter-editor-model";
import {
  hasFormattingMarks,
  insertDialogueDash,
  insertSceneBreak,
  toggleInlineMark,
  type InlineMark,
  type SelectionEdit,
  type TextEdit,
} from "@/features/studio/chapter-text-model";

export const FORMATTING_MARKS_WARNING =
  "El texto tiene marcas de formato que el lector mostrará tal cual.";

/**
 * Editor de un capítulo (spec 0004, "Editor"): título y texto simple, con el guardado
 * automático de `ChapterDraftProvider`, "Negrita", "Cursiva", "Diálogo" y "Separador de
 * escena". Mientras se
 * publica, descarta o borra, o si otra pestaña cambió el capítulo, los campos pasan a
 * solo lectura (el texto se puede copiar). `children` va entre el título y el texto (la
 * barra de Claude, aún deshabilitada).
 */
export function ChapterEditor({ children }: { children?: ReactNode }) {
  const {
    title,
    text,
    errors,
    words,
    autosave,
    changeTitle,
    changeText,
    changeSelection,
    retrySave,
  } = useChapterDraft();
  const textRef = useRef<HTMLTextAreaElement>(null);
  const pendingSelection = useRef<Omit<SelectionEdit, "text"> | null>(null);
  const ids = useId();

  const formattingMarks = useMemo(() => hasFormattingMarks(text), [text]);
  const status = autosave.status;
  const locked = status.kind === "conflict" || status.kind === "busy";

  // Tras un cambio desde la barra, el foco vuelve al texto con la selección que deja.
  useLayoutEffect(() => {
    const area = textRef.current;
    const selection = pendingSelection.current;
    if (area === null || selection === null) return;
    pendingSelection.current = null;
    area.focus();
    area.setSelectionRange(selection.selectionStart, selection.selectionEnd);
  }, [text]);

  function applyEdit(result: SelectionEdit) {
    const area = textRef.current;
    if (area === null) return;
    if (result.text === text) {
      area.focus();
      area.setSelectionRange(result.selectionStart, result.selectionEnd);
      return;
    }
    pendingSelection.current = result;
    changeText(result.text);
  }

  function insert(edit: (text: string, cursor: number) => TextEdit) {
    const area = textRef.current;
    if (area === null) return;
    const result = edit(text, area.selectionStart);
    applyEdit({
      text: result.text,
      selectionStart: result.cursor,
      selectionEnd: result.cursor,
    });
  }

  function toggleMark(mark: InlineMark) {
    const area = textRef.current;
    if (area === null) return;
    applyEdit(
      toggleInlineMark(text, area.selectionStart, area.selectionEnd, mark),
    );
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
        <ToolbarButton
          label="Negrita"
          className="w-11 font-bold"
          disabled={locked}
          onClick={() => toggleMark("**")}
        >
          B
        </ToolbarButton>
        <ToolbarButton
          label="Cursiva"
          className="w-11 font-serif italic"
          disabled={locked}
          onClick={() => toggleMark("*")}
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
          onSelect={(event) =>
            changeSelection({
              start: event.currentTarget.selectionStart,
              end: event.currentTarget.selectionEnd,
            })
          }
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
              onClick={retrySave}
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
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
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
