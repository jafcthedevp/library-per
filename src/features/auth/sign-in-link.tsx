"use client";

import { Link } from "@/components/ui/link";

import { routes } from "@/lib/routes";
import { useInternalPathname } from "@/lib/i18n/language-context";

/** "Entrar" en la cabecera: al terminar se vuelve a la página actual. */
export function SignInLink() {
  const pathname = useInternalPathname();
  return (
    <Link
      href={routes.signIn(pathname)}
      className="flex min-h-11 items-center rounded-full border border-zinc-700 px-5 text-sm text-snow no-underline hover:border-zinc-500"
    >
      Entrar
    </Link>
  );
}
