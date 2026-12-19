"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Suspense,
  useCallback,
  useOptimistic,
  useRef,
  useState,
  useTransition,
  type RefObject,
} from "react";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";
import { formatShortDate } from "@/lib/domain/books";
import type { Comment, Reader } from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import { CommentComposer } from "@/features/comments/comment-composer";
import {
  citationSource,
  editedTitle,
  likeCountShown,
  likeLabel,
  threadToggleLabel,
} from "@/features/comments/comment-model";
import {
  useCommunity,
  useCommunityViewer,
} from "@/features/comments/community-context";

export type CommentTone = "dark" | "light";

const toneStyles = {
  dark: {
    avatarSize: "md",
    replyAvatarSize: "sm",
    avatarPalette: ["bg-avatar-wine text-snow", "bg-avatar-teal text-snow"],
    authorAvatar: "bg-snow text-night",
    authorBadge: "bg-rose-deep text-rose-soft",
    meta: "text-zinc-400",
    body: "text-sm text-zinc-200",
    replyBody: "text-[13px] text-zinc-200",
    citationBox: "bg-night-panel",
    citationText: "text-[15px]",
    citationSource: "text-[11px] text-zinc-400",
    threadToggle: "text-rose",
    action: "text-zinc-400",
    error: "text-rose",
  },
  light: {
    avatarSize: "lg",
    replyAvatarSize: "sm",
    avatarPalette: [
      "bg-avatar-rose text-zinc-900",
      "bg-avatar-sky text-zinc-900",
      "bg-avatar-lilac text-zinc-900",
    ],
    authorAvatar: "bg-zinc-900 text-white",
    authorBadge: "bg-rose-wash text-rose-ink-deep",
    meta: "text-stone-500",
    body: "text-[15px]",
    replyBody: "text-sm",
    citationBox: "bg-paper-strong",
    citationText: "text-base",
    citationSource: "text-xs text-stone-600",
    threadToggle: "text-rose-ink",
    action: "text-stone-600",
    error: "text-rose-ink-deep",
  },
} as const satisfies Record<CommentTone, Record<string, unknown>>;

/** Color estable por lector: el mismo lector siempre tiene el mismo avatar. */
export function avatarToneFor(reader: Reader, tone: CommentTone): string {
  const styles = toneStyles[tone];
  if (reader.isAuthor) return styles.authorAvatar;
  const hash = [...reader.id].reduce(
    (sum, char) => sum + char.charCodeAt(0),
    0,
  );
  const palette = styles.avatarPalette;
  return palette[hash % palette.length] ?? palette[0];
}

function AuthorName({ reader, tone }: { reader: Reader; tone: CommentTone }) {
  return (
    <>
      <strong>{reader.displayName}</strong>
      {reader.isAuthor && (
        <span
          className={cn(
            "ml-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
            toneStyles[tone].authorBadge,
          )}
        >
          Autor
        </span>
      )}
    </>
  );
}

/** "· editado", con la hora de la edición en `title` y en `<time dateTime>`. */
function EditedMark({ editedAt }: { editedAt: string | null }) {
  if (editedAt === null) return null;
  return (
    <>
      {" · "}
      <time dateTime={editedAt} title={editedTitle(editedAt)}>
        editado
      </time>
    </>
  );
}

const ACTION_BUTTON =
  "min-h-9 cursor-pointer border-0 bg-transparent px-2 text-inherit";

interface LikeButtonProps {
  comment: Comment;
}

/** Me gusta mientras se lee la sesión: el número, sin acción. */
function LikePlaceholder({ comment }: LikeButtonProps) {
  return (
    <span className="inline-flex min-h-9 items-center px-2">
      {likeLabel(comment.likeCount)}
    </span>
  );
}

/**
 * Me gusta del comentario. Sin sesión lleva a entrar; con sesión cambia al instante
 * (`useOptimistic`) y vuelve atrás si la acción falla.
 */
function LikeButton({
  comment,
  errorClassName,
}: LikeButtonProps & { errorClassName: string }) {
  const { viewer, likedCommentIds } = useCommunityViewer();
  const { actions } = useCommunity();
  const pathname = usePathname();
  const likedOnServer = likedCommentIds.includes(comment.id);
  const [liked, setLiked] = useOptimistic(likedOnServer);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  if (viewer.kind === "anonymous") {
    const label = likeLabel(comment.likeCount);
    return (
      <Link
        href={routes.signIn(pathname)}
        aria-label={`${label}. Entra para dar Me gusta`}
        className="inline-flex min-h-9 items-center px-2 text-inherit no-underline"
      >
        {label}
      </Link>
    );
  }

  function toggle() {
    const next = !liked;
    setError(null);
    startTransition(async () => {
      setLiked(next);
      const result = await actions.toggleCommentLike(comment.id, next);
      if (!result.ok) setError(result.message);
    });
  }

  return (
    <>
      <button
        type="button"
        aria-pressed={liked}
        onClick={toggle}
        className={cn(ACTION_BUTTON, liked && "font-semibold")}
      >
        {likeLabel(likeCountShown(comment.likeCount, likedOnServer, liked))}
      </button>
      {error !== null && (
        <span role="alert" className={cn("self-center", errorClassName)}>
          {error}
        </span>
      )}
    </>
  );
}

/** "Responder" solo aparece con sesión (sin ella, la caja ya invita a entrar). */
function ReplyToggle({
  open,
  onToggle,
  buttonRef,
}: {
  open: boolean;
  onToggle: () => void;
  buttonRef: RefObject<HTMLButtonElement | null>;
}) {
  const { viewer } = useCommunityViewer();
  if (viewer.kind === "anonymous") return null;
  return (
    <button
      ref={buttonRef}
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      className={ACTION_BUTTON}
    >
      Responder
    </button>
  );
}

interface CommentItemProps {
  comment: Comment;
  tone: CommentTone;
  defaultThreadOpen?: boolean;
}

export function CommentItem({
  comment,
  tone,
  defaultThreadOpen = false,
}: CommentItemProps) {
  const styles = toneStyles[tone];
  const [threadOpen, setThreadOpen] = useState(defaultThreadOpen);
  const [replyOpen, setReplyOpen] = useState(false);
  const replyButtonRef = useRef<HTMLButtonElement>(null);
  const hasReplies = comment.replies.length > 0;

  const closeReply = useCallback(() => {
    setReplyOpen(false);
    replyButtonRef.current?.focus();
  }, []);
  const replyPosted = useCallback(() => {
    setReplyOpen(false);
    // La respuesta nueva aparece dentro del hilo: se abre para verla.
    setThreadOpen(true);
    replyButtonRef.current?.focus();
  }, []);

  return (
    <article className="flex gap-3">
      <Avatar
        reader={comment.author}
        size={styles.avatarSize}
        toneClassName={avatarToneFor(comment.author, tone)}
      />
      <div className="min-w-0 flex-1">
        <p className="text-[13px]">
          <AuthorName reader={comment.author} tone={tone} />{" "}
          <span className={styles.meta}>
            {comment.citation ? (
              "citó una frase"
            ) : (
              <>
                ·{" "}
                <time dateTime={comment.createdAt}>
                  {formatShortDate(comment.createdAt)}
                </time>
              </>
            )}
            <EditedMark editedAt={comment.editedAt} />
          </span>
        </p>

        {comment.citation && (
          <figure
            className={cn("my-2 rounded-xl px-3.5 py-3", styles.citationBox)}
          >
            <blockquote
              className={cn("font-serif leading-[1.4]", styles.citationText)}
            >
              “{comment.citation.text}”
            </blockquote>
            {comment.citation.source && (
              <figcaption className={cn("mt-1", styles.citationSource)}>
                {citationSource(comment.citation.source)}
              </figcaption>
            )}
          </figure>
        )}

        <p
          className={cn(
            "leading-[1.45]",
            comment.citation ? "" : "mt-1",
            styles.body,
          )}
        >
          {comment.body}
        </p>

        <div
          className={cn(
            "mt-1.5 -ml-2 flex flex-wrap gap-1 text-[13px]",
            styles.action,
          )}
        >
          <Suspense fallback={<LikePlaceholder comment={comment} />}>
            <LikeButton comment={comment} errorClassName={styles.error} />
            <ReplyToggle
              open={replyOpen}
              onToggle={() => setReplyOpen((open) => !open)}
              buttonRef={replyButtonRef}
            />
          </Suspense>
          {hasReplies && (
            <button
              type="button"
              aria-expanded={threadOpen}
              onClick={() => setThreadOpen((open) => !open)}
              className={cn(
                "min-h-9 cursor-pointer border-0 bg-transparent px-2 text-[13px] font-semibold",
                styles.threadToggle,
              )}
            >
              {threadToggleLabel(threadOpen, comment.replies.length)}
            </button>
          )}
        </div>

        {replyOpen && (
          <CommentComposer
            tone={tone}
            parentId={comment.id}
            onCancel={closeReply}
            onPosted={replyPosted}
          />
        )}

        {hasReplies && threadOpen && (
          <ul className="mt-2.5 flex list-none flex-col gap-3.5 p-0">
            {comment.replies.map((reply) => (
              <li key={reply.id} className="flex gap-2.5">
                <Avatar
                  reader={reply.author}
                  size={styles.replyAvatarSize}
                  toneClassName={avatarToneFor(reply.author, tone)}
                />
                <div className="min-w-0">
                  <p className="text-[13px]">
                    <AuthorName reader={reply.author} tone={tone} />
                    <span className={styles.meta}>
                      <EditedMark editedAt={reply.editedAt} />
                    </span>
                  </p>
                  <p className={cn("mt-1 leading-[1.45]", styles.replyBody)}>
                    {reply.body}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}
