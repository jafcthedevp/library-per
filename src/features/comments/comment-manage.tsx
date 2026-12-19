"use client";

import {
  useActionState,
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { ConfirmStrip } from "@/components/ui/confirm-strip";
import { useDisclosure } from "@/components/ui/use-disclosure";
import { cn } from "@/lib/cn";
import type { Comment } from "@/lib/domain/types";
import {
  EDIT_FIELDS,
  IDLE_EDIT,
  REPORT_QUESTION,
  REPORT_THANKS,
  commentCounterLabel,
  commentPermissions,
  deleteQuestion,
} from "@/features/comments/comment-model";
import type { CommentTone } from "@/features/comments/comment-item";
import {
  useCommunity,
  useCommunityViewer,
} from "@/features/comments/community-context";

export const manageToneStyles = {
  dark: {
    panel: "border-zinc-700 bg-night-raised text-snow",
    item: "hover:bg-night-panel",
    input: "border-zinc-700 bg-night text-snow",
    button: "border-zinc-600 bg-transparent text-snow",
    primary: "border-snow bg-snow text-night",
    note: "text-zinc-400",
    error: "text-rose",
    info: "text-zinc-200",
  },
  light: {
    panel: "border-stone-200 bg-white text-zinc-900",
    item: "hover:bg-stone-100",
    input: "border-stone-300 bg-white text-zinc-900",
    button: "border-stone-400 bg-transparent text-zinc-900",
    primary: "border-zinc-900 bg-zinc-900 text-white",
    note: "text-stone-600",
    error: "text-rose-ink-deep",
    info: "text-zinc-800",
  },
} as const satisfies Record<CommentTone, Record<string, string>>;

type Mode =
  | { kind: "view" }
  | { kind: "editing" }
  | { kind: "confirm"; action: "delete" | "report" };

type Notice = { tone: "info" | "error"; text: string };

/**
 * Adónde va el foco cuando un comentario desaparece: al comentario siguiente; si no
 * hay, a la lista (raíces) o al comentario raíz (respuestas).
 */
export function focusTargetAfterRemoval(
  article: HTMLElement,
): HTMLElement | null {
  const item = article.closest("li");
  const next = item?.nextElementSibling?.querySelector("article");
  if (next instanceof HTMLElement) return next;
  const list = item?.parentElement;
  if (!list) return null;
  if (list.hasAttribute("data-removal-focus")) return list;
  const root = list.closest("article");
  return root instanceof HTMLElement ? root : null;
}

/**
 * Estado de gestión de un comentario (editar, borrar, reportar, fijar). `articleRef`
 * apunta al `<article>` del comentario y `menuButtonRef` al botón ⋯, adonde vuelve el
 * foco al terminar.
 */
export function useCommentManagement(comment: Comment) {
  const { actions } = useCommunity();
  const [mode, setMode] = useState<Mode>({ kind: "view" });
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pending, startTransition] = useTransition();
  const articleRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  const backToMenu = useCallback(() => {
    setMode({ kind: "view" });
    menuButtonRef.current?.focus();
  }, []);

  function confirm(action: "delete" | "report") {
    setNotice(null);
    setMode({ kind: "confirm", action });
  }

  function runConfirmed(action: "delete" | "report") {
    // El destino del foco se calcula antes: tras borrar, el comentario ya no está.
    const article = articleRef.current;
    const focusTarget =
      action === "delete" && article ? focusTargetAfterRemoval(article) : null;
    startTransition(async () => {
      const result =
        action === "delete"
          ? await actions.removeComment(comment.id)
          : await actions.reportComment(comment.id);
      if (!result.ok) {
        setNotice({ tone: "error", text: result.message });
        backToMenu();
        return;
      }
      if (action === "delete") {
        focusTarget?.focus();
        return;
      }
      setNotice({ tone: "info", text: REPORT_THANKS });
      backToMenu();
    });
  }

  function togglePin() {
    setNotice(null);
    startTransition(async () => {
      const result = await actions.pinComment(comment.id, !comment.pinned);
      if (!result.ok) setNotice({ tone: "error", text: result.message });
      menuButtonRef.current?.focus();
    });
  }

  const manage = {
    mode,
    notice,
    pending,
    startEditing: () => {
      setNotice(null);
      setMode({ kind: "editing" });
    },
    stopEditing: backToMenu,
    confirm,
    runConfirmed,
    cancelConfirm: backToMenu,
    togglePin,
  };
  return { articleRef, menuButtonRef, manage };
}

export type CommentManagement = ReturnType<
  typeof useCommentManagement
>["manage"];

interface CommentManageProps {
  comment: Comment;
  isRoot: boolean;
  tone: CommentTone;
  manage: CommentManagement;
}

interface CommentMenuProps extends CommentManageProps {
  /** Botón ⋯: adonde vuelve el foco al terminar de editar, confirmar o fijar. */
  buttonRef: RefObject<HTMLButtonElement | null>;
}

/** Hueco del botón ⋯ mientras se lee la sesión, para que la fila no salte. */
export function CommentMenuPlaceholder() {
  return <span aria-hidden="true" className="inline-block size-9" />;
}

/** Una opción del menú ⋯. */
export interface ManageOption {
  label: string;
  onSelect: () => void;
}

interface ManageMenuProps {
  /** Nombre accesible del botón ⋯ ("Más acciones · …"). */
  label: string;
  options: readonly ManageOption[];
  /** Hay un cambio en camino: las opciones esperan. */
  pending: boolean;
  tone: CommentTone;
  buttonRef: RefObject<HTMLButtonElement | null>;
}

/**
 * Menú ⋯ (patrón de divulgación). Sin opciones no se dibuja. El botón no se
 * deshabilita: el foco vuelve a él al terminar, y un botón deshabilitado no lo recibe;
 * mientras un cambio está en camino se deshabilitan las opciones.
 */
export function ManageMenu({
  label,
  options,
  pending,
  tone,
  buttonRef,
}: ManageMenuProps) {
  const { open, close, containerProps, buttonProps, panelProps } =
    useDisclosure(buttonRef);
  const styles = manageToneStyles[tone];
  if (options.length === 0) return null;

  const itemClassName = cn(
    "flex min-h-11 w-full cursor-pointer items-center rounded-lg border-0 bg-transparent px-3 text-left text-sm text-inherit disabled:cursor-wait disabled:opacity-60",
    styles.item,
  );

  return (
    <div {...containerProps} className="relative ml-auto">
      <button
        {...buttonProps}
        type="button"
        aria-label={label}
        className="flex size-9 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-lg text-inherit"
      >
        <span aria-hidden="true">⋯</span>
      </button>
      <div
        {...panelProps}
        className={cn(
          "absolute right-0 z-20 mt-1 w-44 rounded-xl border p-1.5 shadow-lg",
          styles.panel,
        )}
      >
        {open && (
          <ul className="flex list-none flex-col p-0">
            {options.map((option) => (
              <li key={option.label}>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    close();
                    option.onSelect();
                  }}
                  className={itemClassName}
                >
                  {option.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Menú ⋯ del comentario: solo las opciones que quien mira puede usar. */
export function CommentMenu({
  comment,
  isRoot,
  tone,
  manage,
  buttonRef,
}: CommentMenuProps) {
  const { viewer } = useCommunityViewer();
  const permissions = commentPermissions(viewer, comment.author.id, isRoot);
  const options: ManageOption[] = [];
  if (permissions.edit) {
    options.push({ label: "Editar", onSelect: manage.startEditing });
  }
  if (permissions.pin) {
    options.push({
      label: comment.pinned ? "Desfijar" : "Fijar",
      onSelect: manage.togglePin,
    });
  }
  if (permissions.report) {
    options.push({
      label: "Reportar",
      onSelect: () => manage.confirm("report"),
    });
  }
  if (permissions.remove) {
    options.push({ label: "Borrar", onSelect: () => manage.confirm("delete") });
  }
  return (
    <ManageMenu
      label={`Más acciones · comentario de ${comment.author.displayName}`}
      options={options}
      pending={manage.pending}
      tone={tone}
      buttonRef={buttonRef}
    />
  );
}

/** Confirmación pendiente o aviso del último cambio, bajo el comentario. */
export function CommentManageStatus({
  comment,
  isRoot,
  tone,
  manage,
}: CommentManageProps) {
  const styles = manageToneStyles[tone];
  const { mode, notice } = manage;

  if (mode.kind === "confirm") {
    return (
      <ConfirmStrip
        question={
          mode.action === "delete"
            ? deleteQuestion(isRoot, comment.replies.length)
            : REPORT_QUESTION
        }
        confirmLabel={mode.action === "delete" ? "Borrar" : "Reportar"}
        onConfirm={() => manage.runConfirmed(mode.action)}
        onCancel={manage.cancelConfirm}
        pending={manage.pending}
        className="mt-2 text-[13px]"
        buttonClassName={styles.button}
      />
    );
  }
  if (notice === null) return null;
  return notice.tone === "error" ? (
    <p role="alert" className={cn("mt-1.5 text-[13px]", styles.error)}>
      {notice.text}
    </p>
  ) : (
    <p role="status" className={cn("mt-1.5 text-[13px]", styles.info)}>
      {notice.text}
    </p>
  );
}

interface CommentEditFormProps {
  comment: Comment;
  tone: CommentTone;
  onDone: () => void;
}

/** Caja de edición en el lugar del texto: Guardar, Cancelar o Escape. */
export function CommentEditForm({
  comment,
  tone,
  onDone,
}: CommentEditFormProps) {
  const { actions } = useCommunity();
  const [state, formAction, pending] = useActionState(
    actions.editComment,
    IDLE_EDIT,
  );
  const [body, setBody] = useState(comment.body);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const inputId = useId();
  const errorId = useId();
  const counterId = useId();
  const styles = manageToneStyles[tone];

  const savedAt = state.status === "saved" ? state.savedAt : null;
  useLayoutEffect(() => {
    if (savedAt !== null) onDone();
  }, [savedAt, onDone]);

  const error = state.status === "error" ? state.message : null;
  // Al abrir y tras un error, el foco va a la caja; tras guardar, lo mueve `onDone`.
  useLayoutEffect(() => {
    if (state.status !== "saved") inputRef.current?.focus();
  }, [state]);

  const counter = commentCounterLabel(body);
  const describedBy =
    [error ? errorId : null, counter ? counterId : null]
      .filter((id) => id !== null)
      .join(" ") || undefined;

  function cancelWithEscape(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Escape") return;
    event.preventDefault();
    onDone();
  }

  return (
    <form action={formAction} className="mt-1 flex flex-col gap-2">
      <input type="hidden" name={EDIT_FIELDS.commentId} value={comment.id} />
      <label htmlFor={inputId} className="sr-only">
        Editar el comentario
      </label>
      <textarea
        ref={inputRef}
        id={inputId}
        name={EDIT_FIELDS.body}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        onKeyDown={cancelWithEscape}
        aria-invalid={error !== null}
        aria-describedby={describedBy}
        className={cn(
          "field-sizing-content max-h-48 min-h-20 resize-none rounded-xl border px-3 py-2 text-sm leading-normal",
          styles.input,
        )}
      />
      {error !== null && (
        <p id={errorId} role="alert" className={cn("text-xs", styles.error)}>
          {error}
        </p>
      )}
      {counter !== null && (
        <p id={counterId} className={cn("text-xs", styles.note)}>
          {counter}
        </p>
      )}
      <div className="flex gap-2 text-[13px]">
        <button
          type="submit"
          disabled={pending}
          className={cn(
            "min-h-11 cursor-pointer rounded-full border px-4 font-semibold disabled:cursor-wait disabled:opacity-60",
            styles.primary,
          )}
        >
          Guardar
        </button>
        <button
          type="button"
          onClick={onDone}
          className={cn(
            "min-h-11 cursor-pointer rounded-full border px-4",
            styles.button,
          )}
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}
