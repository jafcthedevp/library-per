"use client";

import { Link } from "@/components/ui/link";
import {
  useActionState,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/cn";
import { SITE_NAME } from "@/lib/site";
import type { QuoteColor, Viewer } from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import { QUOTE_MAX_LENGTH } from "@/features/reader/reader-model";
import {
  CITE_FIELDS,
  citeProblem,
  IDLE_PUBLISH,
  noteCounterLabel,
  QUOTE_CARD_COLORS,
  quoteCardColor,
  type CiteSelection,
  type PublishQuoteState,
} from "@/features/cite/cite-model";
import { PublishControl } from "@/features/cite/publish-control";

interface QuoteComposerProps {
  bookSlug: string;
  bookTitle: string;
  chapterNumber: number;
  selection: CiteSelection;
  /** Quién mira; llega fuera de la caché. */
  viewer: Promise<Viewer>;
  publishQuote: (
    previous: PublishQuoteState,
    formData: FormData,
  ) => Promise<PublishQuoteState>;
}

const sectionTitleClassName =
  "mb-2 block text-xs font-normal tracking-[0.08em] text-ink-muted uppercase";

/**
 * Pantalla "Citar un fragmento": selección, vista previa de la tarjeta, comentario y
 * publicar. Si la selección no se puede publicar, dice por qué y cómo arreglarlo.
 */
export function QuoteComposer({
  bookSlug,
  bookTitle,
  chapterNumber,
  selection,
  viewer,
  publishQuote,
}: QuoteComposerProps) {
  const [state, action, publishing] = useActionState(
    publishQuote,
    IDLE_PUBLISH,
  );
  const [colorId, setColorId] = useState<QuoteColor>("vino");
  const [note, setNote] = useState("");
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const noteId = useId();
  const counterId = useId();
  const errorId = useId();
  const problemId = useId();
  const text = selection.kind === "empty" ? null : selection.text;
  const problem = citeProblem(selection);
  const error = state.status === "error" ? state.message : null;
  const published = state.status === "published";

  useLayoutEffect(() => {
    if (state.status === "error") noteRef.current?.focus();
  }, [state]);

  return (
    <form
      action={action}
      noValidate
      className="flex flex-col gap-4 px-5 pt-4 pb-6"
    >
      <input type="hidden" name={CITE_FIELDS.bookSlug} value={bookSlug} />
      <input
        type="hidden"
        name={CITE_FIELDS.chapterNumber}
        value={chapterNumber}
      />
      <input type="hidden" name={CITE_FIELDS.text} value={text ?? ""} />
      <input type="hidden" name={CITE_FIELDS.color} value={colorId} />

      <section aria-labelledby="cita-seleccion">
        <h2 id="cita-seleccion" className={sectionTitleClassName}>
          1 · Selecciona en el texto
        </h2>
        {text !== null && (
          <p className="font-serif text-[17px] leading-[1.6] text-ink-muted">
            […]{" "}
            <mark className="rounded-[3px] bg-crimson/20 text-ink">{text}</mark>{" "}
            […]
          </p>
        )}
        {problem !== null && (
          <p
            id={problemId}
            className={cn(
              "text-[15px] leading-normal",
              text === null ? "text-ink-muted" : "mt-2 text-rose-ink-deep",
            )}
          >
            {problem.reason}{" "}
            <Link
              href={routes.chapter(bookSlug, chapterNumber)}
              className="font-semibold text-ink"
            >
              Vuelve al capítulo
            </Link>{" "}
            {problem.advice}
          </p>
        )}
        <p className="mt-1.5 text-xs text-ink-muted">
          Máximo {QUOTE_MAX_LENGTH} caracteres por cita
        </p>
      </section>

      <section aria-labelledby="cita-vista-previa">
        <h2 id="cita-vista-previa" className={sectionTitleClassName}>
          2 · Así se verá tu cita
        </h2>
        <figure
          className="flex h-[220px] flex-col justify-between rounded-[18px] p-6 text-white transition-colors"
          style={{ backgroundColor: quoteCardColor(colorId) }}
        >
          <blockquote className="line-clamp-5 font-serif text-[22px] leading-[1.35]">
            “{text ?? "Tu frase aparecerá aquí"}”
          </blockquote>
          <figcaption className="flex items-end justify-between text-xs">
            <span>
              {bookTitle} · Cap. {chapterNumber}
            </span>
            <span className="font-serif text-base font-semibold">
              {SITE_NAME}
            </span>
          </figcaption>
        </figure>
        <div
          role="group"
          aria-label="Color de la tarjeta"
          className="mt-2.5 flex gap-2.5"
        >
          {QUOTE_CARD_COLORS.map((option) => {
            const selected = option.id === colorId;
            return (
              <button
                key={option.id}
                type="button"
                aria-label={option.name}
                aria-pressed={selected}
                disabled={published}
                onClick={() => setColorId(option.id)}
                style={{ backgroundColor: option.color }}
                className={cn(
                  "size-11 cursor-pointer rounded-full border-[3px] disabled:cursor-default",
                  selected ? "border-crimson" : "border-transparent",
                )}
              />
            );
          })}
        </div>
      </section>

      <section>
        <label htmlFor={noteId} className={sectionTitleClassName}>
          3 · Tu comentario (opcional)
        </label>
        <textarea
          ref={noteRef}
          id={noteId}
          name={CITE_FIELDS.note}
          rows={2}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          readOnly={published}
          placeholder="¿Por qué te quedaste con esta frase?"
          aria-invalid={error !== null}
          aria-describedby={
            error === null ? counterId : `${counterId} ${errorId}`
          }
          className="field-sizing-content max-h-48 min-h-20 w-full resize-none rounded-xl border border-sand-border bg-white px-3.5 py-3 text-[15px] text-ink placeholder:text-ink-muted"
        />
        <p id={counterId} className="mt-1 text-xs text-ink-muted">
          {noteCounterLabel(note)} caracteres
        </p>
      </section>

      <div className="flex flex-col gap-2.5">
        {error !== null && (
          <p
            id={errorId}
            role="alert"
            className="text-center text-sm text-rose-ink-deep"
          >
            {error}
          </p>
        )}
        <PublishControl
          citeHref={routes.chapterCite(
            bookSlug,
            chapterNumber,
            text ?? undefined,
          )}
          problemId={problem === null ? null : problemId}
          viewer={viewer}
          publishing={publishing}
          published={published}
        />
        <button
          type="button"
          disabled
          title="Disponible pronto"
          className="h-[52px] cursor-not-allowed rounded-full border border-ink bg-transparent text-[15px] font-medium text-ink"
        >
          Compartir en redes como imagen
        </button>
        <p className="text-center text-xs text-ink-muted">
          Compartir como imagen estará disponible pronto.
        </p>
      </div>
    </form>
  );
}
