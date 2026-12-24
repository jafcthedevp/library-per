"use client";

import { useState } from "react";

import { PillTabs, type PillTab } from "@/components/ui/pill-tabs";
import type { Comment, LimitedList, Thread } from "@/lib/domain/types";
import type { BookArtSource } from "@/features/book-art/book-art-model";
import { CommentComposer } from "@/features/comments/comment-composer";
import {
  CommunityProvider,
  type CommunityContextValue,
} from "@/features/comments/community-context";
import { CommentList } from "@/features/comments/comment-list";
import { ThreadList } from "@/features/comments/thread-list";

type ViewTab = "comments" | "threads";

const TABS: readonly PillTab<ViewTab>[] = [
  { id: "comments", label: "Comentarios" },
  { id: "threads", label: "Hilos" },
];

export interface CommentsViewProps {
  /** Aquello sobre lo que se comenta: la frase del Quote o el título del capítulo. */
  contextText: string;
  /** Aviso sobre ese texto (un Quote cuyo párrafo ya no está), o `null`. */
  contextNotice: string | null;
  /** El libro del que sale: su imagen en escritorio, su color en móvil. */
  art: BookArtSource;
  /** Libro de los hilos: enlazan a su página y ahí se abren hilos nuevos. */
  bookSlug: string;
  comments: LimitedList<Comment>;
  threads: LimitedList<Thread>;
  /** Destino (capítulo o Quote), sesión y Server Actions de la comunidad. */
  community: CommunityContextValue;
}

/** Comentarios e hilos con su caja para escribir: lo mismo en la página y en el panel. */
export function CommentsView({
  bookSlug,
  comments,
  threads,
  community,
}: Pick<CommentsViewProps, "bookSlug" | "comments" | "threads" | "community">) {
  const [tab, setTab] = useState<ViewTab>("comments");
  return (
    <CommunityProvider value={community}>
      <PillTabs
        label="Vista"
        tabs={TABS}
        selected={tab}
        onSelect={setTab}
        className="border-b border-line px-4 pt-1 pb-3 lg:px-6"
        panelClassName="min-h-0 flex-1 overflow-y-auto p-4 max-lg:min-h-80 lg:px-6"
      >
        {tab === "comments" ? (
          // El primer hilo con respuestas se muestra abierto para invitar a leerlo.
          <CommentList comments={comments} tone="light" openFirstThread />
        ) : (
          <ThreadList threads={threads} tone="light" bookSlug={bookSlug} />
        )}
      </PillTabs>
      <CommentComposer tone="light" />
    </CommunityProvider>
  );
}
