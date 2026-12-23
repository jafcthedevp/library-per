"use client";

import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface PillTab<T extends string> {
  id: T;
  label: string;
}

interface PillTabsProps<T extends string> {
  label: string;
  tabs: readonly PillTab<T>[];
  selected: T;
  onSelect: (id: T) => void;
  className?: string;
  /** Contenido del panel de la pestaña seleccionada. */
  children: ReactNode;
  panelClassName?: string;
}

/**
 * Pestañas en forma de píldora con el patrón ARIA de tabs:
 * flechas izquierda/derecha, Inicio y Fin mueven la selección.
 */
export function PillTabs<T extends string>({
  label,
  tabs,
  selected,
  onSelect,
  className,
  children,
  panelClassName,
}: PillTabsProps<T>) {
  const baseId = useId();
  const tabRefs = useRef(new Map<T, HTMLButtonElement>());

  function focusTab(index: number) {
    const tab = tabs[(index + tabs.length) % tabs.length];
    if (!tab) return;
    onSelect(tab.id);
    tabRefs.current.get(tab.id)?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const current = tabs.findIndex((tab) => tab.id === selected);
    switch (event.key) {
      case "ArrowRight":
        event.preventDefault();
        focusTab(current + 1);
        break;
      case "ArrowLeft":
        event.preventDefault();
        focusTab(current - 1);
        break;
      case "Home":
        event.preventDefault();
        focusTab(0);
        break;
      case "End":
        event.preventDefault();
        focusTab(tabs.length - 1);
        break;
      default:
        break;
    }
  }

  return (
    <>
      <div
        role="tablist"
        aria-label={label}
        className={cn("flex gap-2", className)}
      >
        {tabs.map((tab) => {
          const isSelected = tab.id === selected;
          return (
            <button
              key={tab.id}
              ref={(node) => {
                if (node) tabRefs.current.set(tab.id, node);
                else tabRefs.current.delete(tab.id);
              }}
              id={`${baseId}-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`${baseId}-panel`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => onSelect(tab.id)}
              onKeyDown={handleKeyDown}
              className={cn(
                "min-h-10 cursor-pointer rounded-full border border-control px-4 text-sm font-medium",
                isSelected
                  ? "bg-fg text-canvas"
                  : "bg-transparent text-fg-soft",
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <div
        id={`${baseId}-panel`}
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-${selected}`}
        className={panelClassName}
      >
        {children}
      </div>
    </>
  );
}
