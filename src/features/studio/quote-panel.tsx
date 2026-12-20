"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { ConfirmStrip } from "@/components/ui/confirm-strip";
import { cn } from "@/lib/cn";
import type { ChapterStatus } from "@/lib/domain/types";
import { pluralize } from "@/lib/domain/books";
import type { StudioQuote } from "@/lib/data/studio-queries";
import { FRAGMENT_MISSING_NOTICE } from "@/features/quotes/quote-feed-model";
import { useChapterDraft } from "@/features/studio/chapter-draft";
import {
  EMPTY_PICKER,
  addFragment,
  pickerItems,
  selectedFragments,
  selectionFragment,
  toggleFragment,
  type CreateQuotesInput,
  type CreateQuotesResult,
  type DeleteQuoteResult,
  type PickerState,
} from "@/features/studio/quote-picker-model";
import { STUDIO_MESSAGES } from "@/features/studio/studio-errors";

type Notice = { kind: "done" | "error"; message: string } | null;

export const NO_CANDIDATES =
  "No quedan párrafos de hasta 280 caracteres que no sean ya Quotes.";
export const NO_QUOTES = "Este capítulo aún no tiene Quotes.";

function createdMessage(count: number): string {
  return count === 1
    ? "Se creó 1 Quote. Ya está en el feed."
    : `Se crearon ${count} Quotes. Ya están en el feed.`;
}

/**
 * Panel "Fragmentos para Quotes" del Estudio (spec 0004, parte 2). En un borrador solo
 * explica cuándo se eligen. En un capítulo publicado lista los párrafos de hasta 280
 * caracteres de la versión publicada que aún no son Quotes; con el editor abierto,
 * "Usar la selección" añade el fragmento seleccionado. Debajo, los Quotes del capítulo
 * con su aviso si el párrafo ya no está y "Quitar" con confirmación.
 */
export function QuotePanel({
  chapterId,
  status,
  candidates,
  quotes,
  canUseSelection,
  create,
  remove,
}: {
  chapterId: string;
  status: ChapterStatus;
  candidates: readonly string[];
  quotes: readonly StudioQuote[];
  /** Hay editor (y por tanto selección de la que tomar un fragmento). */
  canUseSelection: boolean;
  create: (input: CreateQuotesInput) => Promise<CreateQuotesResult>;
  remove: (input: { quoteId: string }) => Promise<DeleteQuoteResult>;
}) {
  const headingId = useId();
  const [picker, setPicker] = useState<PickerState>(EMPTY_PICKER);
  const [creating, setCreating] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const removeButtons = useRef(new Map<string, HTMLButtonElement>());
  const focusTarget = useRef<
    { kind: "notice" } | { kind: "remove"; id: string } | null
  >(null);

  useEffect(() => {
    const target = focusTarget.current;
    if (target === null) return;
    focusTarget.current = null;
    if (target.kind === "notice") noticeRef.current?.focus();
    else removeButtons.current.get(target.id)?.focus();
  });

  if (status === "borrador") {
    return (
      <PanelFrame headingId={headingId}>
        <p className="text-[13px] leading-[1.45] text-ink-muted">
          {STUDIO_MESSAGES.quotesNeedPublished}
        </p>
      </PanelFrame>
    );
  }

  const existingTexts = quotes.map((quote) => quote.text);
  const items = pickerItems(candidates, picker);
  const selected = selectedFragments(items, picker);

  function report(next: Notice) {
    setNotice(next);
    focusTarget.current = { kind: "notice" };
  }

  function addSelection(text: string) {
    const result = addFragment(picker, text, existingTexts);
    if (!result.ok) {
      report({ kind: "error", message: result.message });
      return;
    }
    setNotice(null);
    setPicker(result.state);
  }

  async function createSelected() {
    if (selected.length === 0) return;
    setCreating(true);
    setNotice(null);
    let result: CreateQuotesResult;
    try {
      result = await create({ chapterId, texts: selected });
    } catch {
      result = {
        status: "failed",
        message: STUDIO_MESSAGES.unknown["create-quotes"],
      };
    }
    setCreating(false);
    if (result.status === "created") {
      setPicker(EMPTY_PICKER);
      report({ kind: "done", message: createdMessage(result.count) });
    } else {
      report({ kind: "error", message: result.message });
    }
  }

  function cancelRemove(id: string) {
    setConfirming(null);
    focusTarget.current = { kind: "remove", id };
  }

  async function confirmRemove(id: string) {
    setRemoving(true);
    let result: DeleteQuoteResult;
    try {
      result = await remove({ quoteId: id });
    } catch {
      result = {
        status: "failed",
        message: STUDIO_MESSAGES.unknown["delete-quote"],
      };
    }
    setRemoving(false);
    setConfirming(null);
    report(
      result.status === "deleted"
        ? { kind: "done", message: "Quote quitado." }
        : { kind: "error", message: result.message },
    );
  }

  return (
    <PanelFrame headingId={headingId}>
      <p className="text-[13px] leading-[1.45] text-ink-muted">
        Marca los pasajes que se volverán Quotes. Salen del texto publicado.
      </p>
      {items.length === 0 ? (
        <p className="text-[13px] text-ink-muted">{NO_CANDIDATES}</p>
      ) : (
        <ul className="flex list-none flex-col gap-2.5 p-0">
          {items.map((text) => (
            <li key={text}>
              <label className="flex cursor-pointer items-start gap-2.5 rounded-[10px] border border-sand-subtle px-3 py-2.5">
                <input
                  type="checkbox"
                  checked={picker.checked.includes(text)}
                  onChange={() => setPicker(toggleFragment(picker, text))}
                  className="mt-0.5 size-5 flex-none accent-crimson"
                />
                <span className="font-serif text-[15px] leading-[1.4] whitespace-pre-line">
                  “{text}”
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
      {canUseSelection && <UseSelectionButton onUse={addSelection} />}
      <button
        type="button"
        disabled={selected.length === 0 || creating}
        onClick={() => void createSelected()}
        className="min-h-11 rounded-[10px] border-0 bg-crimson text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
      >
        {creating
          ? "Creando…"
          : `Crear Quotes seleccionados (${selected.length})`}
      </button>
      {notice !== null && (
        <p
          ref={noticeRef}
          tabIndex={-1}
          role={notice.kind === "error" ? "alert" : "status"}
          className={cn(
            "text-[13px]",
            notice.kind === "error" ? "text-rose-ink-deep" : "text-moss",
          )}
        >
          {notice.message}
        </p>
      )}

      <h3 className="mt-2 text-[13px] font-semibold">
        Quotes de este capítulo
        <span className="font-normal text-ink-muted">
          {" "}
          · {pluralize(quotes.length, "Quote", "Quotes")}
        </span>
      </h3>
      {quotes.length === 0 ? (
        <p className="text-[13px] text-ink-muted">{NO_QUOTES}</p>
      ) : (
        <ul className="flex list-none flex-col gap-2.5 p-0">
          {quotes.map((quote) => (
            <li
              key={quote.id}
              className="flex flex-col gap-2 rounded-[10px] bg-paper px-3 py-2.5"
            >
              <p className="font-serif text-[15px] leading-[1.4] whitespace-pre-line">
                “{quote.text}”
              </p>
              {quote.fragmentMissing && (
                <p className="text-[13px] text-amber-ink">
                  {FRAGMENT_MISSING_NOTICE}
                </p>
              )}
              {confirming === quote.id ? (
                <ConfirmStrip
                  question="¿Quitar este Quote? Se borran sus Me gusta y comentarios."
                  confirmLabel="Quitar"
                  onConfirm={() => void confirmRemove(quote.id)}
                  onCancel={() => cancelRemove(quote.id)}
                  pending={removing}
                  className="text-[13px]"
                  buttonClassName="border-sand-border bg-white text-ink"
                />
              ) : (
                <button
                  ref={(button) => {
                    if (button === null) removeButtons.current.delete(quote.id);
                    else removeButtons.current.set(quote.id, button);
                  }}
                  type="button"
                  disabled={confirming !== null}
                  onClick={() => {
                    setNotice(null);
                    setConfirming(quote.id);
                  }}
                  className="min-h-11 self-start rounded-[10px] border border-sand-border bg-white px-3 text-[13px] text-ink disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Quitar
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </PanelFrame>
  );
}

function PanelFrame({
  headingId,
  children,
}: {
  headingId: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-2.5 rounded-2xl border border-sand-line bg-white p-4"
    >
      <h2 id={headingId} className="text-[15px] font-semibold">
        Fragmentos para Quotes
      </h2>
      {children}
    </section>
  );
}

/** "Usar la selección": toma el fragmento seleccionado en el editor, o dice por qué no. */
function UseSelectionButton({ onUse }: { onUse: (text: string) => void }) {
  const { text, selection } = useChapterDraft();
  const reasonId = useId();
  const fragment = selectionFragment(text, selection.start, selection.end);
  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        disabled={!fragment.ok}
        aria-describedby={fragment.ok ? undefined : reasonId}
        onClick={() => {
          if (fragment.ok) onUse(fragment.text);
        }}
        className="min-h-11 rounded-[10px] border border-sand-border bg-white text-sm text-ink disabled:cursor-not-allowed disabled:opacity-60"
      >
        Usar la selección
      </button>
      {!fragment.ok && (
        <p id={reasonId} className="text-[13px] text-ink-muted">
          {fragment.reason}
        </p>
      )}
    </div>
  );
}
