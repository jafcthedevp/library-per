"use client";

import {
  Suspense,
  useCallback,
  useRef,
  useState,
  useTransition,
  type RefObject,
} from "react";
import { Avatar } from "@/components/ui/avatar";
import { ConfirmStrip } from "@/components/ui/confirm-strip";
import { cn } from "@/lib/cn";
import { formatShortDate } from "@/lib/domain/books";
import type { Comment, LimitedList, ThreadDetail } from "@/lib/domain/types";
import { avatarToneFor } from "@/features/comments/avatar-tone";
import { CommentComposer } from "@/features/comments/comment-composer";
import { AuthorName, EditedMark } from "@/features/comments/comment-item";
import { CommentList } from "@/features/comments/comment-list";
import {
  CommentMenuPlaceholder,
  ManageMenu,
  manageToneStyles,
  type ManageOption,
} from "@/features/comments/comment-manage";
import {
  DELETE_THREAD_QUESTION,
  EMPTY_THREAD_REPLIES_MESSAGE,
  REPORT_THANKS,
  REPORT_THREAD_QUESTION,
  threadPermissions,
} from "@/features/comments/comment-model";
import {
  CommunityProvider,
  useCommunity,
  useCommunityViewer,
  type CommunityContextValue,
} from "@/features/comments/community-context";
import { ThreadEditForm } from "@/features/comments/thread-form";

type Mode =
  | { kind: "view" }
  | { kind: "editing" }
  | { kind: "confirm"; action: "delete" | "report" };

type Notice = { tone: "info" | "error"; text: string };

/**
 * Estado de gestión del hilo (editar, borrar, reportar). Al borrar, la acción lleva a
 * la ficha del libro; si falla, el aviso aparece bajo el hilo y el foco vuelve al ⋯.
 */
function useThreadManagement(thread: ThreadDetail) {
  const { actions } = useCommunity();
  const [mode, setMode] = useState<Mode>({ kind: "view" });
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pending, startTransition] = useTransition();
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  const backToMenu = useCallback(() => {
    setMode({ kind: "view" });
    menuButtonRef.current?.focus();
  }, []);

  function runConfirmed(action: "delete" | "report") {
    startTransition(async () => {
      const result =
        action === "delete"
          ? await actions.removeThread(thread.id)
          : await actions.reportThread(thread.id);
      if (!result.ok) {
        setNotice({ tone: "error", text: result.message });
        backToMenu();
        return;
      }
      // Borrar navega a la ficha del libro desde la acción: no queda nada que mostrar.
      if (action === "report") {
        setNotice({ tone: "info", text: REPORT_THANKS });
        backToMenu();
      }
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
    confirm: (action: "delete" | "report") => {
      setNotice(null);
      setMode({ kind: "confirm", action });
    },
    runConfirmed,
    cancelConfirm: backToMenu,
  };
  return { menuButtonRef, manage };
}

type ThreadManagement = ReturnType<typeof useThreadManagement>["manage"];

function ThreadMenu({
  thread,
  manage,
  buttonRef,
}: {
  thread: ThreadDetail;
  manage: ThreadManagement;
  buttonRef: RefObject<HTMLButtonElement | null>;
}) {
  const { viewer } = useCommunityViewer();
  const permissions = threadPermissions(viewer, thread.openedBy.id);
  const options: ManageOption[] = [];
  if (permissions.edit) {
    options.push({ label: "Editar", onSelect: manage.startEditing });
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
      label={`Más acciones · hilo de ${thread.openedBy.displayName}`}
      options={options}
      pending={manage.pending}
      tone="light"
      buttonRef={buttonRef}
    />
  );
}

/** Confirmación pendiente o aviso del último cambio, bajo el hilo. */
function ThreadStatus({ manage }: { manage: ThreadManagement }) {
  const styles = manageToneStyles.light;
  const { mode, notice } = manage;
  if (mode.kind === "confirm") {
    return (
      <ConfirmStrip
        question={
          mode.action === "delete"
            ? DELETE_THREAD_QUESTION
            : REPORT_THREAD_QUESTION
        }
        confirmLabel={mode.action === "delete" ? "Borrar" : "Reportar"}
        onConfirm={() => manage.runConfirmed(mode.action)}
        onCancel={manage.cancelConfirm}
        pending={manage.pending}
        className="mt-3 text-[13px]"
        buttonClassName={styles.button}
      />
    );
  }
  if (notice === null) return null;
  return notice.tone === "error" ? (
    <p role="alert" className={cn("mt-2 text-[13px]", styles.error)}>
      {notice.text}
    </p>
  ) : (
    <p role="status" className={cn("mt-2 text-[13px]", styles.info)}>
      {notice.text}
    </p>
  );
}

/** Tema, quién lo abrió, fecha, mensaje y el menú ⋯ del hilo. */
function ThreadHeader({ thread }: { thread: ThreadDetail }) {
  const { menuButtonRef, manage } = useThreadManagement(thread);
  return (
    <article aria-labelledby="hilo-tema">
      <h1
        id="hilo-tema"
        className="font-serif text-[30px] leading-[1.15] font-normal sm:text-[36px]"
      >
        {thread.topic}
      </h1>
      <div className="mt-4 flex items-center gap-3">
        <Avatar
          reader={thread.openedBy}
          size="lg"
          toneClassName={avatarToneFor(thread.openedBy, "light")}
        />
        <p className="min-w-0 flex-1 text-[13px] text-stone-600">
          <span className="text-zinc-900">
            <AuthorName reader={thread.openedBy} tone="light" />
          </span>{" "}
          ·{" "}
          <time dateTime={thread.createdAt}>
            {formatShortDate(thread.createdAt)}
          </time>
          <EditedMark editedAt={thread.editedAt} />
        </p>
        <div className="-my-2 flex shrink-0">
          <Suspense fallback={<CommentMenuPlaceholder />}>
            <ThreadMenu
              thread={thread}
              manage={manage}
              buttonRef={menuButtonRef}
            />
          </Suspense>
        </div>
      </div>
      {manage.mode.kind === "editing" ? (
        <ThreadEditForm
          thread={thread}
          tone="light"
          onDone={manage.stopEditing}
        />
      ) : (
        <p className="mt-4 text-[15px] leading-[1.55]">{thread.body}</p>
      )}
      <ThreadStatus manage={manage} />
    </article>
  );
}

interface ThreadViewProps {
  thread: ThreadDetail;
  comments: LimitedList<Comment>;
  /** Destino (el hilo), sesión y Server Actions de la comunidad. */
  community: CommunityContextValue;
}

/** Página de un hilo: el hilo, sus respuestas y la caja para responder. */
export function ThreadView({ thread, comments, community }: ThreadViewProps) {
  return (
    <CommunityProvider value={community}>
      <ThreadHeader thread={thread} />
      <section
        aria-labelledby="respuestas-titulo"
        className="mt-10 border-t border-stone-200 pt-6"
      >
        <h2 id="respuestas-titulo" className="mb-4 text-[17px] font-semibold">
          Respuestas
        </h2>
        <CommentList
          comments={comments}
          tone="light"
          emptyMessage={EMPTY_THREAD_REPLIES_MESSAGE}
        />
      </section>
      <div className="mt-6 border-t border-stone-200">
        <CommentComposer tone="light" />
      </div>
    </CommunityProvider>
  );
}
