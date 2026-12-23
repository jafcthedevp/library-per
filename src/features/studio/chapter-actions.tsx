"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type RefObject } from "react";

import { ConfirmStrip } from "@/components/ui/confirm-strip";
import { cn } from "@/lib/cn";
import type { ChapterStatus } from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import {
  chapterActionsOffer,
  type ChapterRef,
  type DeleteChapterResult,
  type DiscardChangesResult,
  type PublishChapterResult,
} from "@/features/studio/chapter-actions-model";
import { useChapterDraft } from "@/features/studio/chapter-draft";
import {
  canStartAction,
  hasUnsavedChanges,
  type SaveChapterInput,
} from "@/features/studio/chapter-editor-model";
import { STUDIO_MESSAGES } from "@/features/studio/studio-errors";
import { useLocalizePath } from "@/lib/i18n/language-context";

type ChapterAction = "publish" | "discard" | "remove";

type Mode =
  | { kind: "idle" }
  | { kind: "confirm"; action: ChapterAction }
  | { kind: "running"; action: ChapterAction };

type Notice = { kind: "done" | "error"; message: string } | null;

export const EMPTY_CHAPTER_REASON = STUDIO_MESSAGES.emptyChapter;
export const INVALID_DRAFT_REASON =
  "Revisa los campos marcados antes de publicar.";

const BUSY_LABEL: Record<ChapterAction, string> = {
  publish: "Publicando…",
  discard: "Descartando…",
  remove: "Borrando…",
};

/**
 * "Publicar capítulo" / "Publicar cambios", "Descartar cambios" y "Borrar capítulo" en la
 * cabecera del editor (spec 0004, bloque 4). Cada una pide confirmación en línea con el
 * foco en "Cancelar"; al terminar, el foco va al aviso del resultado (o vuelve al botón
 * si se cancela). Mientras corre, el guardado automático espera.
 */
export function ChapterActions({
  bookSlug,
  chapterNumber,
  status,
  isLastChapter,
  hasPendingChanges,
  publish,
  discard,
  remove,
}: {
  bookSlug: string;
  chapterNumber: number;
  status: ChapterStatus;
  isLastChapter: boolean;
  hasPendingChanges: boolean;
  publish: (input: SaveChapterInput) => Promise<PublishChapterResult>;
  discard: (input: ChapterRef) => Promise<DiscardChangesResult>;
  remove: (input: ChapterRef) => Promise<DeleteChapterResult>;
}) {
  const draft = useChapterDraft();
  const router = useRouter();
  const localizePath = useLocalizePath();
  const [mode, setMode] = useState<Mode>({ kind: "idle" });
  const [notice, setNotice] = useState<Notice>(null);
  const publishRef = useRef<HTMLButtonElement>(null);
  const discardRef = useRef<HTMLButtonElement>(null);
  const removeRef = useRef<HTMLButtonElement>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const focusTarget = useRef<ChapterAction | "notice" | null>(null);

  const offer = chapterActionsOffer({
    status,
    number: chapterNumber,
    isLast: isLastChapter,
    hasPendingChanges,
    hasUnsavedChanges: hasUnsavedChanges(draft.autosave),
  });
  const blocked = !canStartAction(draft.autosave);
  // Un guardado en curso termina enseguida: la confirmación espera a que acabe.
  const saving = draft.autosave.savingRevision !== null;
  const publishReason =
    draft.words === 0
      ? EMPTY_CHAPTER_REASON
      : draft.errors.title !== null || draft.errors.text !== null
        ? INVALID_DRAFT_REASON
        : null;

  useEffect(() => {
    const target = focusTarget.current;
    if (target === null) return;
    focusTarget.current = null;
    const refs = {
      publish: publishRef,
      discard: discardRef,
      remove: removeRef,
      notice: noticeRef,
    } satisfies Record<ChapterAction | "notice", RefObject<HTMLElement | null>>;
    refs[target].current?.focus();
  });

  function open(action: ChapterAction) {
    setNotice(null);
    setMode({ kind: "confirm", action });
  }

  function cancel(action: ChapterAction) {
    focusTarget.current = action;
    setMode({ kind: "idle" });
  }

  function finish(next: Notice) {
    setNotice(next);
    focusTarget.current = "notice";
    setMode({ kind: "idle" });
  }

  /** No se pudo empezar: otra pestaña cambió el capítulo mientras se confirmaba. */
  function cannotStart() {
    finish({ kind: "error", message: STUDIO_MESSAGES.chapterChanged });
  }

  async function runPublish() {
    const snapshot = draft.beginAction(BUSY_LABEL.publish);
    if (snapshot === null) {
      cannotStart();
      return;
    }
    setMode({ kind: "running", action: "publish" });
    const wasDraft = status === "borrador";
    let result: PublishChapterResult;
    try {
      result = await publish(snapshot);
    } catch {
      result = {
        status: "failed",
        message: STUDIO_MESSAGES.unknown["publish-chapter"],
      };
    }
    switch (result.status) {
      case "published":
        draft.finishAction({ kind: "synced", version: result.version });
        finish({
          kind: "done",
          message: wasDraft
            ? "Capítulo publicado. Ya lo ven los lectores."
            : "Cambios publicados. Ya los ven los lectores.",
        });
        return;
      case "not-published":
        draft.finishAction({ kind: "synced", version: result.version });
        finish({ kind: "error", message: result.message });
        return;
      case "conflict":
        draft.finishAction({ kind: "conflict", message: result.message });
        finish({ kind: "error", message: result.message });
        return;
      case "failed":
        draft.finishAction({ kind: "unchanged" });
        finish({ kind: "error", message: result.message });
        return;
    }
  }

  async function runDiscard() {
    const snapshot = draft.beginAction(BUSY_LABEL.discard);
    if (snapshot === null) {
      cannotStart();
      return;
    }
    setMode({ kind: "running", action: "discard" });
    let result: DiscardChangesResult;
    try {
      result = await discard({
        chapterId: snapshot.chapterId,
        version: snapshot.version,
      });
    } catch {
      result = {
        status: "failed",
        message: STUDIO_MESSAGES.unknown["discard-changes"],
      };
    }
    switch (result.status) {
      case "discarded":
        draft.finishAction(
          { kind: "synced", version: result.version },
          { title: result.title, text: result.text },
        );
        finish({
          kind: "done",
          message: "Cambios descartados. Vuelves a la versión publicada.",
        });
        return;
      case "conflict":
        draft.finishAction({ kind: "conflict", message: result.message });
        finish({ kind: "error", message: result.message });
        return;
      case "failed":
        draft.finishAction({ kind: "unchanged" });
        finish({ kind: "error", message: result.message });
        return;
    }
  }

  async function runRemove() {
    const snapshot = draft.beginAction(BUSY_LABEL.remove);
    if (snapshot === null) {
      cannotStart();
      return;
    }
    setMode({ kind: "running", action: "remove" });
    let result: DeleteChapterResult;
    try {
      result = await remove({
        chapterId: snapshot.chapterId,
        version: snapshot.version,
      });
    } catch {
      result = {
        status: "failed",
        message: STUDIO_MESSAGES.unknown["delete-chapter"],
      };
    }
    switch (result.status) {
      case "deleted":
        // El capítulo ya no existe: se abre el anterior sin dejar el borrado en el
        // historial. El editor sigue ocupado hasta desmontarse (no guarda nada más).
        router.replace(
          localizePath(
            routes.studioChapter(bookSlug, result.previousChapterNumber),
          ),
        );
        return;
      case "conflict":
        draft.finishAction({ kind: "conflict", message: result.message });
        finish({ kind: "error", message: result.message });
        return;
      case "failed":
        draft.finishAction({ kind: "unchanged" });
        finish({ kind: "error", message: result.message });
        return;
    }
  }

  const run: Record<ChapterAction, () => Promise<void>> = {
    publish: runPublish,
    discard: runDiscard,
    remove: runRemove,
  };

  const confirmation: Record<
    ChapterAction,
    { question: string; confirmLabel: string }
  > = {
    publish:
      offer.publish === "changes"
        ? {
            question:
              "¿Publicar los cambios? Los lectores verán la versión nueva.",
            confirmLabel: "Publicar cambios",
          }
        : {
            question: `¿Publicar el capítulo ${chapterNumber}? Los lectores lo verán.`,
            confirmLabel: "Publicar",
          },
    discard: {
      question: "¿Descartar los cambios? Vuelves a la versión publicada.",
      confirmLabel: "Descartar",
    },
    remove: {
      question: `¿Borrar el capítulo ${chapterNumber}? No se puede deshacer.`,
      confirmLabel: "Borrar",
    },
  };

  const secondary =
    "min-h-11 rounded-[10px] border border-sand-border bg-white px-4 text-sm text-ink disabled:cursor-not-allowed disabled:opacity-60";

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {mode.kind === "idle" ? (
        <>
          {offer.remove && (
            <button
              ref={removeRef}
              type="button"
              disabled={blocked}
              onClick={() => open("remove")}
              className={secondary}
            >
              Borrar capítulo
            </button>
          )}
          {offer.discard && (
            <button
              ref={discardRef}
              type="button"
              disabled={blocked}
              onClick={() => open("discard")}
              className={secondary}
            >
              Descartar cambios
            </button>
          )}
          {offer.publish !== null && (
            <>
              {publishReason !== null && (
                <p className="text-[13px] text-ink-muted">{publishReason}</p>
              )}
              <button
                ref={publishRef}
                type="button"
                disabled={blocked || publishReason !== null}
                onClick={() => open("publish")}
                className="min-h-11 rounded-[10px] border-0 bg-ink px-[18px] text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {offer.publish === "changes"
                  ? "Publicar cambios"
                  : "Publicar capítulo"}
              </button>
            </>
          )}
        </>
      ) : (
        <ConfirmStrip
          question={confirmation[mode.action].question}
          confirmLabel={confirmation[mode.action].confirmLabel}
          onConfirm={() => void run[mode.action]()}
          onCancel={() => cancel(mode.action)}
          pending={mode.kind === "running" || saving}
          className="max-w-md text-sm"
          buttonClassName="border-sand-border bg-white text-ink"
        />
      )}
      {notice !== null && (
        <p
          ref={noticeRef}
          tabIndex={-1}
          role={notice.kind === "error" ? "alert" : "status"}
          className={cn(
            "basis-full text-right text-[13px]",
            notice.kind === "error" ? "text-rose-ink-deep" : "text-moss",
          )}
        >
          {notice.message}
        </p>
      )}
    </div>
  );
}
