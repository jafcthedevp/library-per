"use client";

import { Link } from "@/components/ui/link";
import {
  useActionState,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { buttonClassName } from "@/components/ui/button-styles";
import { cn } from "@/lib/cn";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { fillText } from "@/lib/i18n/format";
import { SITE_NAME } from "@/lib/site";
import type { QuoteColor, Viewer } from "@/lib/domain/types";
import { routes } from "@/lib/routes";
import { QUOTE_MAX_LENGTH } from "@/features/reader/reader-model";
import {
  CITE_FIELDS,
  IDLE_PUBLISH,
  noteCounterLabel,
  QUOTE_CARD_COLORS,
  quoteCardColor,
  quoteLength,
  type CiteSelection,
  type PublishQuoteState,
  type QuoteLength,
} from "@/features/cite/cite-model";
import { PublishControl } from "@/features/cite/publish-control";

interface QuoteComposerProps {
  bookSlug: string;
  bookTitle: string;
  chapterNumber: number;
  selection: CiteSelection;
  /** Quién mira; llega fuera de la caché. */
  viewer: Promise<Viewer>;
  texts: Dictionary["cite"];
  publishQuote: (
    previous: PublishQuoteState,
    formData: FormData,
  ) => Promise<PublishQuoteState>;
}

const sectionTitleClassName = "mb-3 block font-display text-2xl";

const quoteTextClasses: Record<QuoteLength, string> = {
  short: "text-[34px] sm:text-[46px]",
  medium: "text-[28px] sm:text-[36px]",
  long: "text-[22px] sm:text-[28px]",
};

/**
 * Pantalla "Citar un fragmento": la tarjeta tal como quedará, su color, el comentario y
 * publicar. Si la selección no se puede publicar, dice por qué y cómo arreglarlo.
 */
export function QuoteComposer({
  bookSlug,
  bookTitle,
  chapterNumber,
  selection,
  viewer,
  texts,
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
  const colorTitleId = useId();
  const counterId = useId();
  const errorId = useId();
  const problemId = useId();
  const text = selection.kind === "empty" ? null : selection.text;
  const problem =
    selection.kind === "ready" ? null : texts.problems[selection.kind];
  const quote = text ?? texts.empty;
  const error = state.status === "error" ? state.message : null;
  const published = state.status === "published";

  useLayoutEffect(() => {
    if (state.status === "error") noteRef.current?.focus();
  }, [state]);

  return (
    <form
      action={action}
      noValidate
      className="grid items-start gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,1fr)_400px]"
    >
      <input type="hidden" name={CITE_FIELDS.bookSlug} value={bookSlug} />
      <input
        type="hidden"
        name={CITE_FIELDS.chapterNumber}
        value={chapterNumber}
      />
      <input type="hidden" name={CITE_FIELDS.text} value={text ?? ""} />
      <input type="hidden" name={CITE_FIELDS.color} value={colorId} />

      <section aria-label={texts.preview}>
        <figure
          data-theme="dark"
          className="flex min-h-[clamp(320px,56vh,540px)] flex-col justify-between gap-8 rounded-[40px] p-7 text-fg transition-colors duration-400 ease-stage sm:p-11"
          style={{ backgroundColor: quoteCardColor(colorId) }}
        >
          <blockquote
            lang="es"
            className={cn(
              "my-auto font-serif leading-[1.25] text-pretty",
              quoteTextClasses[quoteLength(quote)],
            )}
          >
            “{quote}”
          </blockquote>
          <figcaption className="flex items-end justify-between gap-4 text-sm">
            <span lang="es">
              {bookTitle} · {fillText(texts.chapter, { number: chapterNumber })}
            </span>
            <span className="font-display text-2xl leading-none">
              {SITE_NAME}
            </span>
          </figcaption>
        </figure>
        <p className="mt-3 text-center text-[13px] text-fg-muted">
          {fillText(texts.limit, { max: QUOTE_MAX_LENGTH })}
        </p>
      </section>

      <div className="flex flex-col gap-7">
        {problem !== null && (
          <p
            id={problemId}
            className="rounded-[20px] bg-warning-wash px-5 py-4 text-[15px] text-warning"
          >
            {fillText(problem.reason, { max: QUOTE_MAX_LENGTH })}{" "}
            <Link
              href={routes.chapter(bookSlug, chapterNumber)}
              className="font-semibold text-warning underline"
            >
              {texts.problemLink}
            </Link>{" "}
            {problem.advice}
          </p>
        )}

        <div>
          <h2 id={colorTitleId} className={sectionTitleClassName}>
            {texts.color}
          </h2>
          <div
            role="group"
            aria-labelledby={colorTitleId}
            className="flex gap-3"
          >
            {QUOTE_CARD_COLORS.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-label={texts.colors[option.id]}
                aria-pressed={option.id === colorId}
                disabled={published}
                onClick={() => setColorId(option.id)}
                style={{ backgroundColor: option.color }}
                className={cn(
                  "size-12 cursor-pointer rounded-full border border-control ring-offset-3 ring-offset-canvas transition-shadow duration-150 disabled:cursor-default",
                  option.id === colorId && "ring-2 ring-fg",
                )}
              />
            ))}
          </div>
        </div>

        <div>
          <label htmlFor={noteId} className={sectionTitleClassName}>
            {texts.note}
          </label>
          <textarea
            ref={noteRef}
            id={noteId}
            name={CITE_FIELDS.note}
            rows={3}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            readOnly={published}
            placeholder={texts.notePlaceholder}
            aria-invalid={error !== null}
            aria-describedby={
              error === null ? counterId : `${counterId} ${errorId}`
            }
            className="field-sizing-content max-h-48 min-h-20 w-full resize-none rounded-xl border border-control bg-surface px-3.5 py-3 text-[15px] text-fg placeholder:text-fg-muted"
          />
          <p id={counterId} className="mt-1 text-xs text-fg-muted">
            {fillText(texts.noteCounter, { counter: noteCounterLabel(note) })}
          </p>
        </div>

        <div className="flex flex-col gap-3">
          {error !== null && (
            <p
              id={errorId}
              role="alert"
              className="text-center text-sm text-accent"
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
            texts={texts}
          />
          <button
            type="button"
            disabled
            title={texts.soon}
            className={cn(buttonClassName("secondary"), "min-h-13 text-[15px]")}
          >
            {texts.share}
          </button>
          <p className="text-center text-xs text-fg-muted">{texts.shareSoon}</p>
        </div>
      </div>
    </form>
  );
}
