"use client";

import { useState } from "react";
import { PillTabs, type PillTab } from "@/components/ui/pill-tabs";
import { cn } from "@/lib/cn";
import {
  REACTION_KINDS,
  type Comment,
  type ReactionCounts,
  type ReactionKind,
  type Thread,
} from "@/lib/domain/types";
import { CommentComposer } from "@/features/comments/comment-composer";
import { CommentItem } from "@/features/comments/comment-item";
import {
  CURRENT_READER,
  createLocalComment,
} from "@/features/comments/comment-model";
import { ThreadList } from "@/features/comments/thread-list";
import { reactionLabel } from "@/features/book/reactions";

type ConversationTab = "comments" | "threads";

const TABS: readonly PillTab<ConversationTab>[] = [
  { id: "comments", label: "Comentarios" },
  { id: "threads", label: "Hilos" },
];

interface CommunityPanelProps {
  comments: readonly Comment[];
  threads: readonly Thread[];
  reactionCounts: ReactionCounts;
}

export function CommunityPanel({
  comments,
  threads,
  reactionCounts,
}: CommunityPanelProps) {
  const [tab, setTab] = useState<ConversationTab>("comments");
  const [myReaction, setMyReaction] = useState<ReactionKind | null>(null);
  const [localComments, setLocalComments] = useState<readonly Comment[]>([]);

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
    <aside
      aria-label="Comunidad del libro"
      className="flex h-[680px] max-w-[420px] flex-[1_1_360px] animate-panel-slide flex-col overflow-hidden rounded-[20px] border border-zinc-800 bg-night-raised"
    >
      <section
        aria-labelledby="reacciones-titulo"
        className="border-b border-zinc-800 px-[18px] pt-[18px] pb-3.5"
      >
        <h2 id="reacciones-titulo" className="mb-2.5 text-[15px] font-semibold">
          Reacciones
        </h2>
        <div className="flex flex-wrap gap-2">
          {REACTION_KINDS.map((kind) => {
            const selected = myReaction === kind;
            return (
              <button
                key={kind}
                type="button"
                aria-pressed={selected}
                onClick={() => setMyReaction(selected ? null : kind)}
                className={cn(
                  "min-h-10 cursor-pointer rounded-full border px-3.5 text-[13px] font-medium text-snow",
                  selected
                    ? "border-rose bg-rose-deep"
                    : "border-zinc-700 bg-transparent",
                )}
              >
                {reactionLabel(kind, reactionCounts[kind], selected)}
              </button>
            );
          })}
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
          <ul className="flex list-none flex-col gap-[18px] p-0">
            {[...comments, ...localComments].map((comment) => (
              <li key={comment.id}>
                <CommentItem comment={comment} tone="dark" />
              </li>
            ))}
          </ul>
        ) : (
          <ThreadList threads={threads} tone="dark" />
        )}
      </PillTabs>

      <CommentComposer tone="dark" onSubmit={addComment} />
    </aside>
  );
}
