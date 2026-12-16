"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { CloseIcon } from "@/components/ui/icons";
import { PillTabs, type PillTab } from "@/components/ui/pill-tabs";
import type { Comment, Thread } from "@/lib/domain/types";
import { CommentComposer } from "@/features/comments/comment-composer";
import { CommentItem } from "@/features/comments/comment-item";
import {
  CURRENT_READER,
  createLocalComment,
} from "@/features/comments/comment-model";
import { ThreadList } from "@/features/comments/thread-list";

type SheetTab = "comments" | "threads";

const TABS: readonly PillTab<SheetTab>[] = [
  { id: "comments", label: "Comentarios" },
  { id: "threads", label: "Hilos" },
];

interface CommentsSheetProps {
  /** Texto sobre el que se comenta (el Quote o el título del capítulo). */
  contextText: string;
  /** Fondo detrás de la hoja (color profundo de la portada). */
  backgroundColor: string;
  closeHref: string;
  comments: readonly Comment[];
  threads: readonly Thread[];
}

/** Hoja inferior de comentarios e hilos (pantalla móvil). */
export function CommentsSheet({
  contextText,
  backgroundColor,
  closeHref,
  comments,
  threads,
}: CommentsSheetProps) {
  const [tab, setTab] = useState<SheetTab>("comments");
  const [localComments, setLocalComments] = useState<readonly Comment[]>([]);
  const composerRef = useRef<HTMLInputElement>(null);
  // El primer hilo con respuestas se muestra abierto para invitar a leerlo.
  const firstThreadId = comments.find((c) => c.replies.length > 0)?.id ?? null;

  function addComment(body: string) {
    const comment = createLocalComment(
      crypto.randomUUID(),
      body,
      CURRENT_READER,
      new Date(),
    );
    setLocalComments((current) => [...current, comment]);
  }

  return (
    <div
      className="relative mx-auto flex min-h-dvh max-w-[480px] flex-col overflow-hidden"
      style={{ backgroundColor }}
    >
      <p
        aria-hidden="true"
        className="mx-6 mt-[90px] mb-6 font-serif text-[22px] leading-[1.3] text-white/55"
      >
        “{contextText}”
      </p>

      <section
        aria-labelledby="comentarios-titulo"
        className="flex min-h-[650px] flex-1 flex-col rounded-t-[22px] bg-stone-50 text-zinc-900"
      >
        <div className="flex flex-col items-center px-4 pt-2.5">
          <span aria-hidden="true" className="h-1 w-10 rounded bg-zinc-300" />
          <div className="mt-1 flex w-full items-center justify-between">
            <h1 id="comentarios-titulo" className="text-[17px] font-semibold">
              Comentarios
            </h1>
            <Link
              href={closeHref}
              aria-label="Cerrar comentarios"
              className="flex size-11 items-center justify-center text-zinc-900"
            >
              <CloseIcon size={20} />
            </Link>
          </div>
        </div>

        <PillTabs
          label="Vista"
          tabs={TABS}
          selected={tab}
          onSelect={setTab}
          tone="light"
          className="border-b border-stone-200 px-4 pt-1 pb-3"
          panelClassName="flex-1 overflow-y-auto p-4"
        >
          {tab === "comments" ? (
            <ul className="flex list-none flex-col gap-5 p-0">
              {[...comments, ...localComments].map((comment) => (
                <li key={comment.id}>
                  <CommentItem
                    comment={comment}
                    tone="light"
                    showActions
                    defaultThreadOpen={comment.id === firstThreadId}
                    onReply={() => composerRef.current?.focus()}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <ThreadList threads={threads} tone="light" />
          )}
        </PillTabs>

        <CommentComposer
          tone="light"
          onSubmit={addComment}
          inputRef={composerRef}
        />
      </section>
    </div>
  );
}
