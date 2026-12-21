"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useId, useState } from "react";
import { cn } from "@/lib/cn";
import { CITE_TEXT_PARAM } from "@/lib/routes";
import { SITE_NAME } from "@/lib/site";
import type { QuoteColor } from "@/lib/domain/types";
import { QUOTE_MAX_LENGTH } from "@/features/reader/reader-model";
import {
  QUOTE_CARD_COLORS,
  citeTextFromParam,
} from "@/features/cite/cite-model";

interface QuoteComposerProps {
  bookTitle: string;
  chapterNumber: number;
  chapterHref: string;
}

/** Pantalla "Citar un fragmento": selección, vista previa de la tarjeta y comentario. */
export function QuoteComposer({
  bookTitle,
  chapterNumber,
  chapterHref,
}: QuoteComposerProps) {
  const searchParams = useSearchParams();
  const text = citeTextFromParam(searchParams.get(CITE_TEXT_PARAM));
  const [colorId, setColorId] = useState<QuoteColor>("vino");
  const commentId = useId();
  const cardColor =
    QUOTE_CARD_COLORS.find((option) => option.id === colorId) ??
    QUOTE_CARD_COLORS[0];

  return (
    <div className="flex flex-col gap-4 px-5 pt-4 pb-6">
      <section aria-labelledby="cita-seleccion">
        <h2
          id="cita-seleccion"
          className="mb-2 text-xs font-normal tracking-[0.08em] text-ink-muted uppercase"
        >
          1 · Selecciona en el texto
        </h2>
        {text ? (
          <p className="font-serif text-[17px] leading-[1.6] text-ink-muted">
            […]{" "}
            <mark className="rounded-[3px] bg-crimson/20 text-ink">{text}</mark>{" "}
            […]
          </p>
        ) : (
          <p className="text-[15px] leading-normal text-ink-muted">
            Aún no has elegido una frase.{" "}
            <Link href={chapterHref} className="font-semibold text-ink">
              Vuelve al capítulo
            </Link>{" "}
            y selecciona la oración que quieres citar.
          </p>
        )}
        <p className="mt-1.5 text-xs text-ink-muted">
          Máximo {QUOTE_MAX_LENGTH} caracteres por cita
        </p>
      </section>

      <section aria-labelledby="cita-vista-previa">
        <h2
          id="cita-vista-previa"
          className="mb-2 text-xs font-normal tracking-[0.08em] text-ink-muted uppercase"
        >
          2 · Así se verá tu cita
        </h2>
        <figure
          className="flex h-[220px] flex-col justify-between rounded-[18px] p-6 text-white transition-colors"
          style={{ backgroundColor: cardColor.color }}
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
                onClick={() => setColorId(option.id)}
                style={{ backgroundColor: option.color }}
                className={cn(
                  "size-11 cursor-pointer rounded-full border-[3px]",
                  selected ? "border-crimson" : "border-transparent",
                )}
              />
            );
          })}
        </div>
      </section>

      <section>
        <label
          htmlFor={commentId}
          className="mb-2 block text-xs tracking-[0.08em] text-ink-muted uppercase"
        >
          3 · Tu comentario (opcional)
        </label>
        <textarea
          id={commentId}
          rows={2}
          placeholder="¿Por qué te quedaste con esta frase?"
          className="w-full resize-none rounded-xl border border-sand-border bg-white px-3.5 py-3 text-[15px] text-ink placeholder:text-ink-muted"
        />
      </section>

      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          disabled
          title="Disponible cuando se pueda iniciar sesión"
          className="h-[52px] cursor-not-allowed rounded-full border-0 bg-ink text-[15px] font-semibold text-white"
        >
          Publicar en {SITE_NAME}
        </button>
        <button
          type="button"
          disabled
          title="Disponible pronto"
          className="h-[52px] cursor-not-allowed rounded-full border border-ink bg-transparent text-[15px] font-medium text-ink"
        >
          Compartir en redes como imagen
        </button>
        <p className="text-center text-xs text-ink-muted">
          Publicar y compartir estarán disponibles pronto.
        </p>
      </div>
    </div>
  );
}
