"use client";

import { Link } from "@/components/ui/link";
import {
  Suspense,
  useActionState,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { cn } from "@/lib/cn";
import type { ThreadDetail } from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import type { CommentTone } from "@/features/comments/avatar-tone";
import {
  IDLE_EDIT,
  IDLE_OPEN_THREAD,
  THREAD_FIELDS,
  THREAD_TOPIC_MAX_LENGTH,
  commentCounterLabel,
} from "@/features/comments/comment-model";
import { characterCount } from "@/lib/domain/text";
import {
  useCommunity,
  useCommunityViewer,
} from "@/features/comments/community-context";
import { useInternalPathname } from "@/lib/i18n/language-context";

const toneStyles = {
  dark: {
    toggle: "min-h-11 border-zinc-600 text-snow",
    label: "text-zinc-200",
    input: "border-zinc-700 bg-night text-snow placeholder:text-zinc-400",
    primary: "border-snow bg-snow text-night",
    secondary: "border-zinc-600 bg-transparent text-snow",
    note: "text-zinc-400",
    error: "text-rose",
  },
  light: {
    toggle: "min-h-12 border-stone-400 text-zinc-900",
    label: "text-zinc-800",
    input: "border-stone-300 bg-white text-zinc-900 placeholder:text-stone-500",
    primary: "border-zinc-900 bg-zinc-900 text-white",
    secondary: "border-stone-400 bg-transparent text-zinc-900",
    note: "text-stone-600",
    error: "text-rose-ink-deep",
  },
} as const satisfies Record<CommentTone, Record<string, string>>;

/** El contador del tema aparece cerca del límite (como el del mensaje). */
const TOPIC_COUNTER_FROM = 100;

function topicCounterLabel(topic: string): string | null {
  const count = characterCount(topic);
  return count >= TOPIC_COUNTER_FROM
    ? `${count}/${THREAD_TOPIC_MAX_LENGTH}`
    : null;
}

interface ThreadFieldsProps {
  tone: CommentTone;
  topic: string;
  body: string;
  onTopicChange: (topic: string) => void;
  onBodyChange: (body: string) => void;
  error: string | null;
  topicRef: RefObject<HTMLInputElement | null>;
  onEscape: () => void;
  submitLabel: string;
  pending: boolean;
}

/** Tema y Mensaje, con contadores, el error y los botones (abrir y editar un hilo). */
function ThreadFields({
  tone,
  topic,
  body,
  onTopicChange,
  onBodyChange,
  error,
  topicRef,
  onEscape,
  submitLabel,
  pending,
}: ThreadFieldsProps) {
  const styles = toneStyles[tone];
  const topicId = useId();
  const bodyId = useId();
  const errorId = useId();
  const topicCounterId = useId();
  const bodyCounterId = useId();
  const topicCounter = topicCounterLabel(topic);
  const bodyCounter = commentCounterLabel(body);
  const errorRef = error === null ? null : errorId;

  function cancelWithEscape(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "Escape") return;
    event.preventDefault();
    onEscape();
  }

  const describe = (...ids: (string | null)[]) =>
    ids.filter((id) => id !== null).join(" ") || undefined;
  const fieldClassName = cn(
    "w-full rounded-xl border px-3 py-2 text-sm leading-normal",
    styles.input,
  );

  return (
    <>
      <div className="flex flex-col gap-1">
        <label htmlFor={topicId} className={cn("text-sm", styles.label)}>
          Tema
        </label>
        <input
          ref={topicRef}
          id={topicId}
          name={THREAD_FIELDS.topic}
          value={topic}
          onChange={(event) => onTopicChange(event.target.value)}
          onKeyDown={cancelWithEscape}
          aria-invalid={error !== null}
          aria-describedby={describe(
            errorRef,
            topicCounter === null ? null : topicCounterId,
          )}
          className={cn("min-h-11", fieldClassName)}
        />
        {topicCounter !== null && (
          <p id={topicCounterId} className={cn("text-xs", styles.note)}>
            {topicCounter}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={bodyId} className={cn("text-sm", styles.label)}>
          Mensaje
        </label>
        <textarea
          id={bodyId}
          name={THREAD_FIELDS.body}
          value={body}
          onChange={(event) => onBodyChange(event.target.value)}
          onKeyDown={cancelWithEscape}
          aria-invalid={error !== null}
          aria-describedby={describe(
            errorRef,
            bodyCounter === null ? null : bodyCounterId,
          )}
          className={cn(
            "field-sizing-content max-h-60 min-h-24 resize-none",
            fieldClassName,
          )}
        />
        {bodyCounter !== null && (
          <p id={bodyCounterId} className={cn("text-xs", styles.note)}>
            {bodyCounter}
          </p>
        )}
      </div>
      {error !== null && (
        <p id={errorId} role="alert" className={cn("text-xs", styles.error)}>
          {error}
        </p>
      )}
      <div className="flex gap-2 text-[13px]">
        <button
          type="submit"
          disabled={pending}
          className={cn(
            "min-h-11 cursor-pointer rounded-full border px-4 font-semibold disabled:cursor-wait disabled:opacity-60",
            styles.primary,
          )}
        >
          {submitLabel}
        </button>
        <button
          type="button"
          onClick={onEscape}
          className={cn(
            "min-h-11 cursor-pointer rounded-full border px-4",
            styles.secondary,
          )}
        >
          Cancelar
        </button>
      </div>
    </>
  );
}

const TOGGLE_LABEL = "Abrir un hilo nuevo";

const toggleClassName =
  "flex items-center justify-center rounded-full border border-dashed bg-transparent px-4 text-sm font-medium no-underline";

interface NewThreadProps {
  bookSlug: string;
  tone: CommentTone;
}

/** Formulario de hilo nuevo, desplegado bajo su botón. Al publicar lleva al hilo. */
function NewThreadForm({
  bookSlug,
  tone,
  formId,
  onClose,
}: NewThreadProps & { formId: string; onClose: () => void }) {
  const { actions } = useCommunity();
  const [state, formAction, pending] = useActionState(
    actions.openThread,
    IDLE_OPEN_THREAD,
  );
  const [topic, setTopic] = useState("");
  const [body, setBody] = useState("");
  const topicRef = useRef<HTMLInputElement>(null);
  const error = state.status === "error" ? state.message : null;

  // Al abrir y tras un error, el foco va al tema.
  useLayoutEffect(() => {
    topicRef.current?.focus();
  }, [state]);

  return (
    <form id={formId} action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name={THREAD_FIELDS.bookSlug} value={bookSlug} />
      <ThreadFields
        tone={tone}
        topic={topic}
        body={body}
        onTopicChange={setTopic}
        onBodyChange={setBody}
        error={error}
        topicRef={topicRef}
        onEscape={onClose}
        submitLabel="Publicar hilo"
        pending={pending}
      />
    </form>
  );
}

function NewThreadEntry({ bookSlug, tone }: NewThreadProps) {
  const { viewer } = useCommunityViewer();
  const pathname = useInternalPathname();
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const formId = useId();
  const styles = toneStyles[tone];

  if (viewer.kind === "anonymous" || !viewer.hasChosenName) {
    const anonymous = viewer.kind === "anonymous";
    return (
      <Link
        href={
          anonymous ? routes.signIn(pathname) : routes.accountName(pathname)
        }
        className={cn(toggleClassName, styles.toggle)}
      >
        {anonymous
          ? "Entra para abrir un hilo"
          : "Elige tu nombre para abrir un hilo"}
      </Link>
    );
  }

  function close() {
    setOpen(false);
    toggleRef.current?.focus();
  }

  return (
    <div className="flex flex-col gap-3">
      <button
        ref={toggleRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? formId : undefined}
        onClick={() => setOpen((value) => !value)}
        className={cn("cursor-pointer", toggleClassName, styles.toggle)}
      >
        {TOGGLE_LABEL}
      </button>
      {open && (
        <NewThreadForm
          bookSlug={bookSlug}
          tone={tone}
          formId={formId}
          onClose={close}
        />
      )}
    </div>
  );
}

/**
 * "Abrir un hilo nuevo". Sin sesión lleva a entrar y sin nombre elegido, a elegirlo
 * (como la caja de comentarios); con sesión despliega el formulario.
 */
export function NewThread(props: NewThreadProps) {
  return (
    <Suspense
      fallback={
        <span className={cn(toggleClassName, toneStyles[props.tone].toggle)}>
          {TOGGLE_LABEL}
        </span>
      }
    >
      <NewThreadEntry {...props} />
    </Suspense>
  );
}

interface ThreadEditFormProps {
  thread: ThreadDetail;
  tone: CommentTone;
  onDone: () => void;
}

/** Edición del tema y el mensaje en su lugar: Guardar, Cancelar o Escape. */
export function ThreadEditForm({ thread, tone, onDone }: ThreadEditFormProps) {
  const { actions } = useCommunity();
  const [state, formAction, pending] = useActionState(
    actions.editThread,
    IDLE_EDIT,
  );
  const [topic, setTopic] = useState(thread.topic);
  const [body, setBody] = useState(thread.body);
  const topicRef = useRef<HTMLInputElement>(null);

  const savedAt = state.status === "saved" ? state.savedAt : null;
  useLayoutEffect(() => {
    if (savedAt !== null) onDone();
  }, [savedAt, onDone]);

  // Al abrir y tras un error, el foco va al tema; tras guardar, lo mueve `onDone`.
  useLayoutEffect(() => {
    if (state.status !== "saved") topicRef.current?.focus();
  }, [state]);

  return (
    <form action={formAction} className="mt-4 flex flex-col gap-3">
      <input type="hidden" name={THREAD_FIELDS.threadId} value={thread.id} />
      <ThreadFields
        tone={tone}
        topic={topic}
        body={body}
        onTopicChange={setTopic}
        onBodyChange={setBody}
        error={state.status === "error" ? state.message : null}
        topicRef={topicRef}
        onEscape={onDone}
        submitLabel="Guardar"
        pending={pending}
      />
    </form>
  );
}
