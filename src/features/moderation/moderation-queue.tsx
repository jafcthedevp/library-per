"use client";

import { Link } from "@/components/ui/link";
import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";

import { ConfirmStrip } from "@/components/ui/confirm-strip";
import { formatDateTime } from "@/lib/domain/books";
import type { ModerationItem, ModerationQueue } from "@/lib/domain/types";
import {
  actionLabel,
  actionText,
  availableActions,
  deleteQuestion,
  doneMessage,
  focusAfterRemoval,
  itemHeading,
  itemHeadingId,
  itemHref,
  MODERATION_MESSAGES,
  MODERATION_SECTION_IDS,
  reportCountLabel,
  writerLabel,
  type ModerationAction,
  type ModerationResult,
} from "@/features/moderation/moderation-model";

/** Lo que la tarjeta envía; la Server Action lo vuelve a validar. */
export interface ModerationInput {
  action: ModerationAction;
  kind: ModerationItem["kind"];
  id: string;
}

export type ModerateAction = (
  input: ModerationInput,
) => Promise<ModerationResult>;

/** Destino del foco si el previsto ya no existe (p. ej. llegaron elementos nuevos). */
export const MODERATION_TITLE_ID = "moderacion-titulo";

interface Removal {
  /** La cola sobre la que se quitaron: si el servidor manda otra, se empieza de cero. */
  source: ModerationQueue;
  ids: ReadonlySet<string>;
}

function withoutRemoved(
  queue: ModerationQueue,
  ids: ReadonlySet<string>,
): ModerationQueue {
  return {
    hidden: queue.hidden.filter((item) => !ids.has(item.id)),
    reported: queue.reported.filter((item) => !ids.has(item.id)),
    hasMore: queue.hasMore,
  };
}

/**
 * La cola de moderación (spec 0009): ocultos y reportados, con sus acciones. Una
 * tarjeta resuelta sale al momento, el mensaje se anuncia y el foco pasa a la siguiente;
 * la acción además pide de nuevo la cola (`refresh()`), y cuando llega se usa esa.
 */
export function ModerationQueueView({
  queue,
  moderate,
}: {
  queue: ModerationQueue;
  moderate: ModerateAction;
}) {
  const [removal, setRemoval] = useState<Removal>({
    source: queue,
    ids: new Set(),
  });
  const [status, setStatus] = useState("");
  /** Id al que mover el foco tras el próximo render (la tarjeta resuelta ya no está). */
  const focusRequest = useRef<string | null>(null);

  let removedIds = removal.ids;
  if (removal.source !== queue) {
    removedIds = new Set();
    setRemoval({ source: queue, ids: removedIds });
  }
  const visible = withoutRemoved(queue, removedIds);
  const isEmpty = visible.hidden.length === 0 && visible.reported.length === 0;

  useEffect(() => {
    const id = focusRequest.current;
    if (id === null) return;
    focusRequest.current = null;
    const target =
      document.getElementById(id) ??
      document.getElementById(MODERATION_TITLE_ID);
    target?.focus();
  });

  function resolved(item: ModerationItem, message: string) {
    focusRequest.current = focusAfterRemoval(visible, item.id);
    setRemoval((current) => ({
      source: current.source,
      ids: new Set([...current.ids, item.id]),
    }));
    setStatus(message);
  }

  return (
    <div className="flex flex-col gap-8">
      <p role="status" className="text-sm text-moss-ink empty:hidden">
        {status}
      </p>

      {isEmpty ? (
        <p
          id={MODERATION_SECTION_IDS.empty}
          tabIndex={-1}
          className="rounded-2xl border border-sand-line bg-white p-8 text-[15px] text-ink-muted"
        >
          {MODERATION_MESSAGES.empty}
        </p>
      ) : (
        <>
          {visible.hidden.length > 0 && (
            <QueueSection
              id={MODERATION_SECTION_IDS.hidden}
              title={`Ocultos (${visible.hidden.length})`}
              help={MODERATION_MESSAGES.hiddenHelp}
            >
              {visible.hidden.map((item) => (
                <ModerationCard
                  key={item.id}
                  item={item}
                  moderate={moderate}
                  onResolved={resolved}
                />
              ))}
            </QueueSection>
          )}
          {visible.reported.length > 0 && (
            <QueueSection
              id={MODERATION_SECTION_IDS.reported}
              title={`Reportados (${visible.reported.length})`}
              help={null}
            >
              {visible.reported.map((item) => (
                <ModerationCard
                  key={item.id}
                  item={item}
                  moderate={moderate}
                  onResolved={resolved}
                />
              ))}
            </QueueSection>
          )}
        </>
      )}

      {visible.hasMore && (
        <p className="text-sm text-ink-muted">{MODERATION_MESSAGES.hasMore}</p>
      )}
    </div>
  );
}

function QueueSection({
  id,
  title,
  help,
  children,
}: {
  id: string;
  title: string;
  help: string | null;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id={id} tabIndex={-1} className="font-serif text-2xl font-normal">
          {title}
        </h2>
        {help !== null && <p className="text-sm text-ink-muted">{help}</p>}
      </div>
      <ul className="flex flex-col gap-4">{children}</ul>
    </section>
  );
}

const buttonClassName =
  "min-h-11 cursor-pointer rounded-[10px] border border-sand-border bg-white px-4 text-sm text-ink disabled:cursor-wait disabled:opacity-60";

function ModerationCard({
  item,
  moderate,
  onResolved,
}: {
  item: ModerationItem;
  moderate: ModerateAction;
  onResolved: (item: ModerationItem, message: string) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const deleteRef = useRef<HTMLButtonElement>(null);
  /** Al cancelar el borrado, el foco vuelve a "Borrar", que reaparece en el render. */
  const returnFocus = useRef(false);
  const headingId = itemHeadingId(item);

  useEffect(() => {
    if (!returnFocus.current) return;
    returnFocus.current = false;
    deleteRef.current?.focus();
  });

  function run(action: ModerationAction) {
    setError(null);
    startTransition(async () => {
      const result = await moderate({ action, kind: item.kind, id: item.id });
      if (result.status === "failed") {
        setError(result.message);
        return;
      }
      onResolved(
        item,
        result.status === "done"
          ? doneMessage(action, item)
          : MODERATION_MESSAGES.gone,
      );
    });
  }

  function cancelDelete() {
    returnFocus.current = true;
    setConfirming(false);
  }

  return (
    <li>
      <article
        aria-labelledby={headingId}
        className="flex flex-col gap-3 rounded-2xl border border-sand-line bg-white p-5 sm:flex-row sm:items-start sm:justify-between sm:gap-6"
      >
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <h3
            id={headingId}
            tabIndex={-1}
            className="text-[15px] leading-snug font-semibold"
          >
            <Link href={itemHref(item)} className="text-ink underline-offset-2">
              {itemHeading(item)}
            </Link>
          </h3>
          {item.hiddenAt !== null && (
            <p className="w-fit rounded-full bg-amber-wash px-3 py-1 text-xs text-amber-ink">
              {MODERATION_MESSAGES.hiddenNotice}
            </p>
          )}
          <p className="text-sm text-ink-muted">
            {writerLabel(item)} · Escrito el{" "}
            <time dateTime={item.createdAt}>
              {formatDateTime(item.createdAt)}
            </time>
          </p>
          {item.kind === "comment" && item.citationText !== null && (
            <blockquote className="border-l-2 border-sand-border pl-3 font-serif text-[15px] text-ink-muted italic">
              {item.citationText}
            </blockquote>
          )}
          {item.kind === "thread" && (
            <p className="font-serif text-lg">{item.topic}</p>
          )}
          {item.kind === "quote" ? (
            <blockquote className="font-serif text-lg whitespace-pre-line">
              “{item.body}”
            </blockquote>
          ) : (
            <p className="text-[15px] leading-relaxed whitespace-pre-line">
              {item.body}
            </p>
          )}
          {item.kind === "quote" && item.note !== null && (
            <p className="text-[15px] leading-relaxed whitespace-pre-line">
              <span className="text-ink-muted">Nota:</span> {item.note}
            </p>
          )}
          <p className="text-sm text-ink-muted">
            {reportCountLabel(item)}
            {item.lastReportedAt !== null && (
              <>
                {" "}
                · el último el{" "}
                <time dateTime={item.lastReportedAt}>
                  {formatDateTime(item.lastReportedAt)}
                </time>
              </>
            )}
          </p>
          {error !== null && (
            <p role="alert" className="text-sm text-rose-ink-deep">
              {error}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2 sm:max-w-[320px] sm:justify-end">
          {confirming ? (
            <ConfirmStrip
              question={deleteQuestion(item)}
              confirmLabel="Borrar"
              onConfirm={() => run("delete")}
              onCancel={cancelDelete}
              pending={pending}
              className="text-sm"
              buttonClassName="border-sand-border bg-white text-ink"
            />
          ) : (
            availableActions(item).map((action) => (
              <button
                key={action}
                ref={action === "delete" ? deleteRef : undefined}
                type="button"
                aria-label={actionLabel(action, item)}
                disabled={pending}
                onClick={() =>
                  action === "delete" ? setConfirming(true) : run(action)
                }
                className={buttonClassName}
              >
                {actionText(action)}
              </button>
            ))
          )}
        </div>
      </article>
    </li>
  );
}
