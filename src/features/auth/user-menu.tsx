"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useDisclosure } from "@/components/ui/use-disclosure";
import { NEXT_PATH_PARAM } from "@/lib/auth/next-path";
import { routes } from "@/lib/routes";

interface UserMenuProps {
  displayName: string;
  initials: string;
  isAuthor: boolean;
  /** Cuenta anterior a la spec 0008, aún sin `@usuario`. */
  needsCompletion: boolean;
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
  needsCompletion,
  signOut,
}: UserMenuProps) {
  const { close, containerProps, buttonProps, panelProps } = useDisclosure();
  const pathname = usePathname();

  return (
    <div {...containerProps} className="relative">
      <button
        {...buttonProps}
        type="button"
        aria-label={`Cuenta de ${displayName}`}
        className="flex size-11 items-center justify-center rounded-full bg-avatar-wine text-[13px] font-semibold text-snow hover:outline-2 hover:outline-zinc-500"
      >
        <span aria-hidden="true">{initials}</span>
      </button>
      <div
        {...panelProps}
        className="absolute right-0 z-20 mt-2 w-60 rounded-2xl border border-zinc-700 bg-night-raised p-2 shadow-xl"
      >
        <p className="truncate px-3 py-2 text-sm font-semibold text-snow">
          {displayName}
        </p>
        <ul className="flex flex-col">
          {needsCompletion ? (
            <li>
              <Link
                href={routes.accountComplete(pathname)}
                onClick={close}
                className={itemClassName}
              >
                Completa tu cuenta
              </Link>
            </li>
          ) : null}
          <li>
            <Link
              href={routes.accountName(pathname)}
              onClick={close}
              className={itemClassName}
            >
              Cambiar nombre
            </Link>
          </li>
          {isAuthor ? (
            <li>
              <Link
                href={routes.studio()}
                onClick={close}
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
