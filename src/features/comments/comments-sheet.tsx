"use client";

import { Link } from "@/components/ui/link";
import { useState } from "react";
import { CloseIcon } from "@/components/ui/icons";
import { PillTabs, type PillTab } from "@/components/ui/pill-tabs";
import type { Comment, LimitedList, Thread } from "@/lib/domain/types";
import { CommentComposer } from "@/features/comments/comment-composer";
import {
  CommunityProvider,
  type CommunityContextValue,
} from "@/features/comments/community-context";
import { CommentList } from "@/features/comments/comment-list";
import { ThreadList } from "@/features/comments/thread-list";

type SheetTab = "comments" | "threads";

const TABS: readonly PillTab<SheetTab>[] = [
  { id: "comments", label: "Comentarios" },
  { id: "threads", label: "Hilos" },
];

interface CommentsSheetProps {
  /** Texto sobre el que se comenta (el Quote o el título del capítulo). */
  contextText: string;
  /** Aviso sobre ese texto (un Quote cuyo párrafo ya no está), o `null`. */
  contextNotice: string | null;
  /** Fondo detrás de la hoja (color profundo de la portada). */
  backgroundColor: string;
  closeHref: string;
  /** Libro de los hilos: enlazan a su página y ahí se abren hilos nuevos. */
  bookSlug: string;
  comments: LimitedList<Comment>;
  threads: LimitedList<Thread>;
  /** Destino (capítulo o Quote), sesión y Server Actions de la comunidad. */
  community: CommunityContextValue;
}

/** Hoja inferior de comentarios e hilos (pantalla móvil). */
export function CommentsSheet({
  contextText,
  contextNotice,
  backgroundColor,
  closeHref,
  bookSlug,
  comments,
  threads,
  community,
}: CommentsSheetProps) {
  const [tab, setTab] = useState<SheetTab>("comments");

  return (
    <CommunityProvider value={community}>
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
        {contextNotice !== null && (
          <p className="mx-6 -mt-3 mb-6 text-sm text-zinc-200">
            {contextNotice}
          </p>
        )}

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
              // El primer hilo con respuestas se muestra abierto para invitar a leerlo.
              <CommentList comments={comments} tone="light" openFirstThread />
            ) : (
              <ThreadList threads={threads} tone="light" bookSlug={bookSlug} />
            )}
          </PillTabs>

          <CommentComposer tone="light" />
        </section>
      </div>
    </CommunityProvider>
  );
}
