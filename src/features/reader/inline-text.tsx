import type { ReactNode } from "react";

import {
  parseInlineMarks,
  type InlineSegment,
} from "@/lib/domain/inline-marks";

function renderSegments(segments: readonly InlineSegment[]): ReactNode[] {
  return segments.map((segment, index) => {
    switch (segment.kind) {
      case "text":
        return segment.text;
      case "strong":
        return (
          <strong key={index} className="font-semibold">
            {renderSegments(segment.children)}
          </strong>
        );
      case "em":
        return <em key={index}>{renderSegments(segment.children)}</em>;
    }
  });
}

/**
 * Texto de un bloque. Con `formatted` (libros propios) muestra la negrita y la cursiva de
 * sus marcas; sin él (clásicos), el texto tal cual.
 */
export function InlineText({
  text,
  formatted,
}: {
  text: string;
  formatted: boolean;
}) {
  if (!formatted) return text;
  return renderSegments(parseInlineMarks(text));
}
