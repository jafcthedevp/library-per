"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type RefObject,
  type FocusEvent as ReactFocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";

/**
 * Patrón de divulgación: un botón que muestra u oculta un panel (spec 0003,
 * "Accesibilidad"). Escape cierra y devuelve el foco al botón; un clic fuera o sacar el
 * foco con Tab también cierran, sin mover el foco. `externalButtonRef` sirve cuando
 * otro componente también necesita devolver el foco al botón.
 */
export function useDisclosure(
  externalButtonRef?: RefObject<HTMLButtonElement | null>,
) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const ownButtonRef = useRef<HTMLButtonElement>(null);
  const buttonRef = externalButtonRef ?? ownButtonRef;

  useEffect(() => {
    if (!open) return;
    function closeOnOutsidePointer(event: PointerEvent) {
      const container = containerRef.current;
      if (
        container &&
        event.target instanceof Node &&
        !container.contains(event.target)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () =>
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, [open]);

  function closeWithEscape(event: ReactKeyboardEvent) {
    if (event.key !== "Escape" || !open) return;
    event.preventDefault();
    setOpen(false);
    buttonRef.current?.focus();
  }

  function closeWhenFocusLeaves(event: ReactFocusEvent) {
    const container = containerRef.current;
    if (
      container &&
      event.relatedTarget instanceof Node &&
      !container.contains(event.relatedTarget)
    ) {
      setOpen(false);
    }
  }

  return {
    open,
    close: () => setOpen(false),
    buttonRef,
    containerProps: {
      ref: containerRef,
      onKeyDown: closeWithEscape,
      onBlur: closeWhenFocusLeaves,
    },
    buttonProps: {
      ref: buttonRef,
      "aria-expanded": open,
      "aria-controls": panelId,
      onClick: () => setOpen((value) => !value),
    },
    panelProps: { id: panelId, hidden: !open },
  };
}
