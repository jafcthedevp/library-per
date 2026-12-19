"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent as ReactFocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";

import { NEXT_PATH_PARAM } from "@/lib/auth/next-path";
import { routes } from "@/lib/routes";

interface UserMenuProps {
  displayName: string;
  initials: string;
  isAuthor: boolean;
  signOut: (formData: FormData) => Promise<void>;
}

const itemClassName =
  "flex min-h-11 w-full items-center rounded-lg px-3 text-left text-sm text-snow no-underline hover:bg-night-panel";

/**
 * Menú de la cuenta en la cabecera (spec 0003): botón que despliega los enlaces.
 * Escape o un clic fuera lo cierran; con Escape el foco vuelve al botón.
 */
export function UserMenu({
  displayName,
  initials,
  isAuthor,
  signOut,
}: UserMenuProps) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const panelId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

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

  // El foco que sale del menú con Tab lo cierra, sin moverlo.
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

  return (
    <div
      ref={containerRef}
      className="relative"
      onKeyDown={closeWithEscape}
      onBlur={closeWhenFocusLeaves}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`Cuenta de ${displayName}`}
        onClick={() => setOpen((value) => !value)}
        className="flex size-11 items-center justify-center rounded-full bg-avatar-wine text-[13px] font-semibold text-snow hover:outline-2 hover:outline-zinc-500"
      >
        <span aria-hidden="true">{initials}</span>
      </button>
      <div
        id={panelId}
        hidden={!open}
        className="absolute right-0 z-20 mt-2 w-60 rounded-2xl border border-zinc-700 bg-night-raised p-2 shadow-xl"
      >
        <p className="truncate px-3 py-2 text-sm font-semibold text-snow">
          {displayName}
        </p>
        <ul className="flex flex-col">
          <li>
            <Link
              href={routes.accountName(pathname)}
              onClick={() => setOpen(false)}
              className={itemClassName}
            >
              Cambiar nombre
            </Link>
          </li>
          {isAuthor ? (
            <li>
              <Link
                href={routes.studio()}
                onClick={() => setOpen(false)}
                className={itemClassName}
              >
                Estudio
              </Link>
            </li>
          ) : null}
          <li>
            <form action={signOut}>
              <input type="hidden" name={NEXT_PATH_PARAM} value={pathname} />
              <button type="submit" className={itemClassName}>
                Salir
              </button>
            </form>
          </li>
        </ul>
      </div>
    </div>
  );
}
