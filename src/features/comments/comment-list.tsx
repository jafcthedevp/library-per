import type { Comment, LimitedList } from "@/lib/domain/types";
import { cn } from "@/lib/cn";
import type { CommentTone } from "@/features/comments/avatar-tone";
import { CommentItem } from "@/features/comments/comment-item";
import {
  EMPTY_COMMENTS_MESSAGE,
  truncatedListNote,
} from "@/features/comments/comment-model";

const toneStyles = {
  dark: { list: "gap-[18px]", note: "text-xs text-zinc-400" },
  light: { list: "gap-5", note: "text-[13px] text-stone-600" },
} as const satisfies Record<CommentTone, Record<string, string>>;

interface CommentListProps {
  comments: LimitedList<Comment>;
  tone: CommentTone;
  /** El primer comentario con respuestas se muestra con el hilo abierto. */
  openFirstThread?: boolean;
  /** Texto sin comentarios (en un hilo: "Todavía no hay respuestas."). */
  emptyMessage?: string;
}

/** Comentarios de un destino, con su estado vacío y el aviso de lista cortada. */
export function CommentList({
  comments,
  tone,
  openFirstThread = false,
  emptyMessage = EMPTY_COMMENTS_MESSAGE,
}: CommentListProps) {
  const styles = toneStyles[tone];
  if (comments.items.length === 0) {
    return <p className={styles.note}>{emptyMessage}</p>;
  }
  const firstThreadId = openFirstThread
    ? (comments.items.find((c) => c.replies.length > 0)?.id ?? null)
    : null;
  return (
    <div className="flex flex-col gap-4">
      {/* Destino del foco si se borra el último comentario (ver comment-manage). */}
      <ul
        aria-label="Comentarios"
        tabIndex={-1}
        data-removal-focus
        className={cn("flex list-none flex-col p-0", styles.list)}
      >
        {comments.items.map((comment) => (
          <li key={comment.id}>
            <CommentItem
              comment={comment}
              tone={tone}
              defaultThreadOpen={comment.id === firstThreadId}
            />
          </li>
        ))}
      </ul>
      {comments.hasMore && (
        <p className={styles.note}>{truncatedListNote("comments")}</p>
      )}
    </div>
  );
}
