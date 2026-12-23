"use client";

import { Link } from "@/components/ui/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { routes } from "@/lib/routes";
import { normalizeSelection } from "@/features/reader/reader-model";

interface SelectionState {
  text: string;
  top: number;
  left: number;
}

const TOOLBAR_OFFSET_PX = 48;

interface SelectableChapterTextProps {
  bookSlug: string;
  chapterNumber: number;
  children: ReactNode;
}

/**
 * Envuelve el texto del capítulo. Al seleccionar una frase aparece una barra con
 * Citar, Comentar y Reaccionar justo encima de la selección.
 */
export function SelectableChapterText({
  bookSlug,
  chapterNumber,
  children,
}: SelectableChapterTextProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [selection, setSelection] = useState<SelectionState | null>(null);

  useEffect(() => {
    function readSelection() {
      const container = containerRef.current;
      const current = window.getSelection();
      if (
        !container ||
        !current ||
        current.isCollapsed ||
        current.rangeCount === 0
      ) {
        setSelection(null);
        return;
      }
      const range = current.getRangeAt(0);
      if (!container.contains(range.commonAncestorContainer)) {
        setSelection(null);
        return;
      }
      const text = normalizeSelection(current.toString());
      if (!text) {
        setSelection(null);
        return;
      }
      const rangeRect = range.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();
      setSelection({
        text,
        top: Math.max(rangeRect.top - containerRect.top - TOOLBAR_OFFSET_PX, 0),
        left: Math.max(rangeRect.left - containerRect.left, 0),
      });
    }

    document.addEventListener("selectionchange", readSelection);
    return () => document.removeEventListener("selectionchange", readSelection);
  }, []);

  return (
    <div ref={containerRef} className="relative">
      {selection && (
        <div
          role="toolbar"
          aria-label="Acciones sobre la selección"
          // Evita que el clic borre la selección antes de seguir el enlace.
          onMouseDown={(event) => event.preventDefault()}
          className="absolute z-10 flex gap-0.5 rounded-full border border-control bg-surface p-1 font-sans"
          style={{ top: selection.top, left: selection.left }}
        >
          <Link
            href={routes.chapterCite(bookSlug, chapterNumber, selection.text)}
            className="rounded-full px-3.5 py-2 text-[13px] text-fg no-underline hover:bg-surface-strong"
          >
            Citar
          </Link>
          <Link
            href={routes.chapterComments(
              bookSlug,
              chapterNumber,
              selection.text,
            )}
            className="rounded-full px-3.5 py-2 text-[13px] text-fg no-underline hover:bg-surface-strong"
          >
            Comentar
          </Link>
          <a
            href="#reacciones"
            className="rounded-full px-3.5 py-2 text-[13px] text-fg no-underline hover:bg-surface-strong"
          >
            Reaccionar
          </a>
        </div>
      )}
      {children}
    </div>
  );
}
