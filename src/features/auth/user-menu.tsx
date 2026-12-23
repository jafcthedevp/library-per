"use client";

import { Link } from "@/components/ui/link";

import { useDisclosure } from "@/components/ui/use-disclosure";
import { NEXT_PATH_PARAM } from "@/lib/auth/next-path";
import { routes } from "@/lib/routes";
import { useInternalPathname } from "@/lib/i18n/language-context";

interface UserMenuProps {
  displayName: string;
  initials: string;
  isAuthor: boolean;
  /** `@usuario` sin la `@`; null en una cuenta anterior a la spec 0008 sin completar. */
  username: string | null;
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
  username,
  signOut,
}: UserMenuProps) {
  const { close, containerProps, buttonProps, panelProps } = useDisclosure();
  const pathname = useInternalPathname();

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
        <div className="px-3 py-2">
          <p className="truncate text-sm font-semibold text-snow">
            {displayName}
          </p>
          {username !== null ? (
            <p className="truncate text-sm text-zinc-400">@{username}</p>
          ) : null}
        </div>
        <ul className="flex flex-col">
          {username === null ? (
            <li>
              <Link
                href={routes.accountComplete(pathname)}
                onClick={close}
                className={itemClassName}
              >
                Completa tu cuenta
              </Link>
            </li>
          ) : (
            <li>
              <Link
                href={routes.profile(username)}
                onClick={close}
                className={itemClassName}
              >
                Tu perfil
              </Link>
            </li>
          )}
          <li>
            <Link
              href={routes.accountName(pathname)}
              onClick={close}
              className={itemClassName}
            >
              Cambiar nombre
            </Link>
          </li>
          <li>
            <Link
              href={routes.accountPassword(pathname)}
              onClick={close}
              className={itemClassName}
            >
              Contraseña
            </Link>
          </li>
          <li>
            <Link
              href={routes.accountPhone()}
              onClick={close}
              className={itemClassName}
            >
              Teléfono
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
