"use client";

import { Link } from "@/components/ui/link";

import type { Dictionary } from "@/lib/i18n/dictionary";
import { fillText } from "@/lib/i18n/format";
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
  texts: Dictionary["accountMenu"];
}

const itemClassName =
  "flex min-h-11 w-full items-center rounded-lg px-3 text-left text-sm text-fg no-underline hover:bg-surface-strong";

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
  texts,
}: UserMenuProps) {
  const { close, containerProps, buttonProps, panelProps } = useDisclosure();
  const pathname = useInternalPathname();

  return (
    <div {...containerProps} className="relative">
      <button
        {...buttonProps}
        type="button"
        aria-label={fillText(texts.label, { name: displayName })}
        className="flex size-11 items-center justify-center rounded-full bg-avatar-wine text-[13px] font-semibold text-snow hover:outline-2 hover:outline-control"
      >
        <span aria-hidden="true">{initials}</span>
      </button>
      <div
        {...panelProps}
        className="absolute right-0 z-20 mt-2 w-60 animate-notice-in rounded-2xl border border-control bg-surface p-2 shadow-xl"
      >
        <div className="px-3 py-2">
          <p className="truncate text-sm font-semibold text-fg">
            {displayName}
          </p>
          {username !== null ? (
            <p className="truncate text-sm text-fg-muted">@{username}</p>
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
                {texts.complete}
              </Link>
            </li>
          ) : (
            <li>
              <Link
                href={routes.profile(username)}
                onClick={close}
                className={itemClassName}
              >
                {texts.profile}
              </Link>
            </li>
          )}
          <li>
            <Link
              href={routes.accountName(pathname)}
              onClick={close}
              className={itemClassName}
            >
              {texts.name}
            </Link>
          </li>
          <li>
            <Link
              href={routes.accountPassword(pathname)}
              onClick={close}
              className={itemClassName}
            >
              {texts.password}
            </Link>
          </li>
          <li>
            <Link
              href={routes.accountPhone()}
              onClick={close}
              className={itemClassName}
            >
              {texts.phone}
            </Link>
          </li>
          {isAuthor ? (
            <li>
              <Link
                href={routes.studio()}
                onClick={close}
                className={itemClassName}
              >
                {texts.studio}
              </Link>
            </li>
          ) : null}
          <li>
            <form action={signOut}>
              <input type="hidden" name={NEXT_PATH_PARAM} value={pathname} />
              <button type="submit" className={itemClassName}>
                {texts.signOut}
              </button>
            </form>
          </li>
        </ul>
      </div>
    </div>
  );
}
