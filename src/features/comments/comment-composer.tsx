"use client";

import { Link } from "@/components/ui/link";
import { useSearchParams } from "next/navigation";
import {
  Suspense,
  useActionState,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { ArrowRightIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import type { CommentTarget } from "@/lib/domain/types";
import { COMMENT_CITATION_PARAM, routes } from "@/lib/routes";
import type { CommentTone } from "@/features/comments/avatar-tone";
import {
  COMMENT_FIELDS,
  IDLE_POST,
  TARGET_FIELDS,
  commentCounterLabel,
} from "@/features/comments/comment-model";
import {
  useCommunity,
  useCommunityViewer,
} from "@/features/comments/community-context";
import { normalizeSelection } from "@/features/reader/reader-model";
import { useInternalPathname } from "@/lib/i18n/language-context";

const toneStyles = {
  dark: {
    form: "px-[18px] pt-3 pb-4 border-zinc-800",
    input: "border-zinc-700 bg-night text-snow placeholder:text-zinc-400",
    button: "bg-snow text-night",
    link: "border-zinc-700 text-snow",
    note: "text-zinc-400",
    error: "text-rose",
    citation: "bg-night-panel",
    secondary: "text-zinc-300",
  },
  light: {
    form: "px-4 pt-3 pb-5 border-stone-200",
    input:
      "border-stone-300 bg-white text-zinc-900 placeholder:text-stone-500 text-[15px]",
    button: "bg-zinc-900 text-white",
    link: "border-stone-300 text-zinc-900",
    note: "text-stone-600",
    error: "text-rose-ink-deep",
    citation: "bg-paper-strong",
    secondary: "text-stone-700",
  },
} as const satisfies Record<CommentTone, Record<string, string>>;

type ToneStyles = (typeof toneStyles)[CommentTone];

interface CommentComposerProps {
  tone: CommentTone;
  /** Comentario raíz al que se responde; sin él, la caja publica un comentario raíz. */
  parentId?: string;
  /** Cierra la caja de respuesta (botón "Cancelar" o Escape). */
  onCancel?: () => void;
  /** Se llama tras publicar (la caja de respuesta se cierra). */
  onPosted?: () => void;
}

/**
 * Caja para comentar o responder. Sin sesión es el enlace "Entra para comentar"; con
 * sesión pero sin nombre público, el enlace para elegirlo (spec 0003, paso 2).
 */
export function CommentComposer({ tone, ...props }: CommentComposerProps) {
  const styles = toneStyles[tone];
  const isReply = props.parentId !== undefined;
  return (
    <div className={cn(isReply ? "mt-2.5" : cn("border-t", styles.form))}>
      <Suspense fallback={<ComposerPlaceholder styles={styles} />}>
        <ComposerForViewer styles={styles} {...props} />
      </Suspense>
    </div>
  );
}

/** Mismo alto que la caja mientras se lee la sesión, para que nada salte. */
function ComposerPlaceholder({ styles }: { styles: ToneStyles }) {
  return (
    <div
      aria-hidden="true"
      className={cn("h-11 rounded-full border opacity-60", styles.input)}
    />
  );
}

function ComposerForViewer({
  styles,
  ...props
}: Omit<CommentComposerProps, "tone"> & { styles: ToneStyles }) {
  const { viewer } = useCommunityViewer();
  const pathname = useInternalPathname();

  if (viewer.kind === "anonymous") {
    return (
      <ComposerLink href={routes.signIn(pathname)} styles={styles}>
        Entra para comentar
      </ComposerLink>
    );
  }
  if (!viewer.hasChosenName) {
    return (
      <ComposerLink href={routes.accountName(pathname)} styles={styles}>
        Elige tu nombre para comentar
      </ComposerLink>
    );
  }
  return <CommentForm styles={styles} {...props} />;
}

function ComposerLink({
  href,
  styles,
  children,
}: {
  href: string;
  styles: ToneStyles;
  children: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "flex min-h-11 items-center justify-center rounded-full border px-4 text-sm font-medium no-underline",
        styles.link,
      )}
    >
      {children}
    </Link>
  );
}

/** Campos ocultos con el destino, como los lee `parseCommentTarget`. */
function TargetFields({ target }: { target: CommentTarget }) {
  return (
    <>
      <input type="hidden" name={TARGET_FIELDS.kind} value={target.kind} />
      {target.kind === "quote" ? (
        <input
          type="hidden"
          name={TARGET_FIELDS.quoteId}
          value={target.quoteId}
        />
      ) : (
        <input
          type="hidden"
          name={TARGET_FIELDS.bookSlug}
          value={target.bookSlug}
        />
      )}
      {target.kind === "chapter" && (
        <input
          type="hidden"
          name={TARGET_FIELDS.chapterNumber}
          value={target.chapterNumber}
        />
      )}
      {target.kind === "thread" && (
        <input
          type="hidden"
          name={TARGET_FIELDS.threadId}
          value={target.threadId}
        />
      )}
    </>
  );
}

/** Frase que llega desde la selección del lector (`?cita=`), solo en un capítulo. */
function useCitationFromUrl(enabled: boolean): string | null {
  const searchParams = useSearchParams();
  if (!enabled) return null;
  const raw = searchParams.get(COMMENT_CITATION_PARAM);
  return raw === null ? null : normalizeSelection(raw);
}

function CommentForm({
  styles,
  parentId,
  onCancel,
  onPosted,
}: Omit<CommentComposerProps, "tone"> & { styles: ToneStyles }) {
  const { target, actions } = useCommunity();
  const [state, formAction, pending] = useActionState(
    actions.postComment,
    IDLE_POST,
  );
  const isReply = parentId !== undefined;
  const citation = useCitationFromUrl(!isReply && target.kind === "chapter");
  const [citationRemoved, setCitationRemoved] = useState(false);
  const [body, setBody] = useState("");
  const [handledPostedAt, setHandledPostedAt] = useState<number | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const inputId = useId();
  const errorId = useId();
  const counterId = useId();

  const postedAt = state.status === "posted" ? state.postedAt : null;
  // Tras publicar se vacía la caja (y la cita) una sola vez por envío.
  if (postedAt !== null && postedAt !== handledPostedAt) {
    setHandledPostedAt(postedAt);
    setBody("");
    setCitationRemoved(true);
  }

  useLayoutEffect(() => {
    if (postedAt === null) return;
    if (onPosted) onPosted();
    else inputRef.current?.focus();
  }, [postedAt, onPosted]);

  const error = state.status === "error" ? state.message : null;
  useLayoutEffect(() => {
    if (error !== null) inputRef.current?.focus();
  }, [error, state]);

  const counter = commentCounterLabel(body);
  const shownCitation = citationRemoved ? null : citation;
  const label = isReply ? "Escribe una respuesta" : "Escribe un comentario";
  const describedBy =
    [error ? errorId : null, counter ? counterId : null]
      .filter((id) => id !== null)
      .join(" ") || undefined;

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Escape" && onCancel) {
      event.preventDefault();
      onCancel();
    }
  }

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <TargetFields target={target} />
      {parentId !== undefined && (
        <input type="hidden" name={COMMENT_FIELDS.parentId} value={parentId} />
      )}
      {shownCitation !== null && (
        <figure
          className={cn(
            "flex items-start gap-2 rounded-xl px-3.5 py-3",
            styles.citation,
          )}
        >
          <blockquote className="flex-1 font-serif text-[15px] leading-[1.4]">
            “{shownCitation}”
          </blockquote>
          <input
            type="hidden"
            name={COMMENT_FIELDS.citationText}
            value={shownCitation}
          />
          <button
            type="button"
            onClick={() => {
              setCitationRemoved(true);
              inputRef.current?.focus();
            }}
            className={cn(
              "min-h-11 flex-none cursor-pointer border-0 bg-transparent px-2 text-[13px] font-medium",
              styles.secondary,
            )}
          >
            Quitar cita
          </button>
        </figure>
      )}
      <div className="flex items-end gap-2">
        <label htmlFor={inputId} className="sr-only">
          {label}
        </label>
        <textarea
          ref={inputRef}
          id={inputId}
          name={COMMENT_FIELDS.body}
          rows={1}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          onKeyDown={handleKeyDown}
          autoFocus={isReply}
          placeholder={`${label}…`}
          aria-invalid={error !== null}
          aria-describedby={describedBy}
          className={cn(
            "field-sizing-content max-h-32 min-h-11 min-w-0 flex-1 resize-none rounded-[22px] border px-4 py-2.5 text-sm leading-normal",
            styles.input,
          )}
        />
        <button
          type="submit"
          disabled={pending}
          aria-label={isReply ? "Enviar respuesta" : "Enviar comentario"}
          className={cn(
            "flex size-11 flex-none cursor-pointer items-center justify-center rounded-full border-0 disabled:cursor-wait disabled:opacity-60",
            styles.button,
          )}
        >
          <ArrowRightIcon />
        </button>
      </div>
      {(error !== null || counter !== null || onCancel) && (
        <div className="flex items-start justify-between gap-3 px-2 text-xs">
          <div className="flex flex-col gap-1">
            {error !== null && (
              <p id={errorId} role="alert" className={styles.error}>
                {error}
              </p>
            )}
            {counter !== null && (
              <p id={counterId} className={styles.note}>
                {counter}
              </p>
            )}
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className={cn(
                "min-h-9 flex-none cursor-pointer border-0 bg-transparent px-2 text-[13px] font-medium",
                styles.secondary,
              )}
            >
              Cancelar
            </button>
          )}
        </div>
      )}
    </form>
  );
}
