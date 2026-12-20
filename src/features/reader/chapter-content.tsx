import type { ChapterBlock } from "@/lib/domain/types";
import { quoteAnchorId } from "@/lib/routes";

/** Texto del capítulo. Un Quote se resalta cuando el lector llega desde el feed. */
export function ChapterContent({
  blocks,
}: {
  blocks: readonly ChapterBlock[];
}) {
  return (
    <div className="flex flex-col gap-[22px] font-serif text-(length:--reader-text-size) leading-[1.7]">
      {blocks.map((block, index) => {
        switch (block.kind) {
          case "paragraph":
            return <p key={index}>{block.text}</p>;
          case "heading":
            return (
              <h2
                key={index}
                className="mt-4 text-center font-serif text-[1.1em] font-semibold"
              >
                {block.text}
              </h2>
            );
          case "verse":
            return (
              <p key={index}>
                {block.lines.map((line, lineIndex) => (
                  <span key={lineIndex} className="block">
                    {line}
                  </span>
                ))}
              </p>
            );
          case "scene-break":
            return (
              <hr
                key={index}
                className="mx-auto my-2 w-16 border-0 border-t border-current opacity-40"
              />
            );
          case "quote":
            return (
              <div
                key={block.quoteId}
                id={quoteAnchorId(block.quoteId)}
                className="group -mx-5 scroll-mt-24 rounded-xl px-5 target:bg-reader-highlight target:py-[18px]"
              >
                <p className="mb-1.5 hidden font-sans text-xs font-semibold text-crimson group-target:block">
                  Llegaste aquí desde este Quote
                </p>
                <p>{block.text}</p>
              </div>
            );
        }
      })}
    </div>
  );
}
