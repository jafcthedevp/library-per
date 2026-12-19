"use client";

import { useState } from "react";
import { PillTabs, type PillTab } from "@/components/ui/pill-tabs";
import type {
  Comment,
  LimitedList,
  ReactionCounts,
  Thread,
} from "@/lib/domain/types";
import { CommentComposer } from "@/features/comments/comment-composer";
import {
  CommunityProvider,
  type CommunityContextValue,
} from "@/features/comments/community-context";
import { CommentList } from "@/features/comments/comment-list";
import { ThreadList } from "@/features/comments/thread-list";
import {
  ReactionButtons,
  type ReactionsValue,
} from "@/features/book/reaction-buttons";

type ConversationTab = "comments" | "threads";

const TABS: readonly PillTab<ConversationTab>[] = [
  { id: "comments", label: "Comentarios" },
  { id: "threads", label: "Hilos" },
];

interface CommunityPanelProps {
  /** Libro de la ficha: sus hilos enlazan a su página y ahí se abren hilos nuevos. */
  bookSlug: string;
  comments: LimitedList<Comment>;
  threads: LimitedList<Thread>;
  reactionCounts: ReactionCounts;
  /** Destino (el libro), sesión y Server Actions de la comunidad. */
  community: CommunityContextValue;
  /** La reacción de quien mira al libro y la acción para cambiarla. */
  reactions: ReactionsValue;
}

export function CommunityPanel({
  bookSlug,
  comments,
  threads,
  reactionCounts,
  community,
  reactions,
}: CommunityPanelProps) {
  const [tab, setTab] = useState<ConversationTab>("comments");

  return (
    <CommunityProvider value={community}>
      <aside
        aria-label="Comunidad del libro"
        className="flex h-[680px] max-w-[420px] flex-[1_1_360px] animate-panel-slide flex-col overflow-hidden rounded-[20px] border border-zinc-800 bg-night-raised"
      >
        <section
          aria-labelledby="reacciones-titulo"
          className="border-b border-zinc-800 px-[18px] pt-[18px] pb-3.5"
        >
          <h2
            id="reacciones-titulo"
            className="mb-2.5 text-[15px] font-semibold"
          >
            Reacciones
          </h2>
          <div className="flex flex-wrap gap-2">
            <ReactionButtons
              reactions={reactions}
              appearance={{ kind: "panel", counts: reactionCounts }}
            />
          </div>
        </section>

        <PillTabs
          label="Conversación"
          tabs={TABS}
          selected={tab}
          onSelect={setTab}
          tone="dark"
          className="border-b border-zinc-800 px-[18px] py-3"
          panelClassName="flex-1 overflow-y-auto px-[18px] py-4"
        >
          {tab === "comments" ? (
            <CommentList comments={comments} tone="dark" />
          ) : (
            <ThreadList threads={threads} tone="dark" bookSlug={bookSlug} />
          )}
        </PillTabs>

        <CommentComposer tone="dark" />
      </aside>
    </CommunityProvider>
  );
}
