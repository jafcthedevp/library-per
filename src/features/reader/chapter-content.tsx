import { Fragment, type ReactNode } from "react";

import { InlineText } from "@/features/reader/inline-text";
import { quoteAnchors } from "@/features/reader/reader-model";
import type { ChapterBlock, ChapterQuote } from "@/lib/domain/types";
import { quoteAnchorId } from "@/lib/routes";

/**
 * Texto del capítulo. Con `formatted` (libros propios) muestra la negrita y la cursiva;
 * los clásicos, tal cual. Cada Quote tiene un ancla en el párrafo que lo contiene, que se
 * resalta cuando el lector llega desde el feed.
 */
export function ChapterContent({
  blocks,
  quotes,
  formatted,
  arrivedText,
}: {
  blocks: readonly ChapterBlock[];
  quotes: readonly ChapterQuote[];
  formatted: boolean;
  /** Aviso sobre el Quote desde el que se llegó. */
  arrivedText: string;
}) {
  const anchors = quoteAnchors(blocks, quotes, formatted);
  return (
    <div className="flex flex-col gap-[22px] font-serif text-(length:--reader-text-size) leading-[1.7]">
      {blocks.map((block, index) => {
        const content = renderBlock(block, formatted);
        const ids = [
          ...(block.kind === "quote" ? [block.quoteId] : []),
          ...(anchors.get(index) ?? []),
        ];
        return ids.length === 0 ? (
          <Fragment key={index}>{content}</Fragment>
        ) : (
          <QuoteAnchor key={index} quoteIds={ids} arrivedText={arrivedText}>
            {content}
          </QuoteAnchor>
        );
      })}
    </div>
  );
}

/** Párrafo con uno o más Quotes: un ancla por Quote; se resalta si alguna es el destino. */
function QuoteAnchor({
  quoteIds,
  arrivedText,
  children,
}: {
  quoteIds: readonly string[];
  arrivedText: string;
  children: ReactNode;
}) {
  return (
    <div className="group -mx-5 rounded-xl px-5 has-[:target]:bg-highlight has-[:target]:py-[18px]">
      {quoteIds.map((id) => (
        <span key={id} id={quoteAnchorId(id)} className="block scroll-mt-24" />
      ))}
      <p className="mb-1.5 hidden font-sans text-xs font-semibold text-accent group-has-[:target]:block">
        {arrivedText}
      </p>
      {children}
    </div>
  );
}

function renderBlock(block: ChapterBlock, formatted: boolean): ReactNode {
  switch (block.kind) {
    case "paragraph":
    case "quote":
      return (
        <p>
          <InlineText text={block.text} formatted={formatted} />
        </p>
      );
    case "heading":
      return (
        <h2 className="mt-4 text-center font-serif text-[1.1em] font-semibold">
          <InlineText text={block.text} formatted={formatted} />
        </h2>
      );
    case "verse":
      return (
        <p>
          {block.lines.map((line, lineIndex) => (
            <span key={lineIndex} className="block">
              <InlineText text={line} formatted={formatted} />
            </span>
          ))}
        </p>
      );
    case "scene-break":
      return (
        <hr className="mx-auto my-2 w-16 border-0 border-t border-current opacity-40" />
      );
  }
}
