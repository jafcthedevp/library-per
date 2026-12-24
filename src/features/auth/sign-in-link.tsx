"use client";

import { Link } from "@/components/ui/link";

import { routes } from "@/lib/routes";
import { useInternalPathname } from "@/lib/i18n/language-context";

/** "Entrar" en la cabecera: al terminar se vuelve a la página actual. */
export function SignInLink({ label }: { label: string }) {
  const pathname = useInternalPathname();
  return (
    <Link
      href={routes.signIn(pathname)}
      className="flex min-h-11 items-center rounded-full border border-control px-4 text-sm text-fg no-underline hover:border-fg sm:px-5"
    >
      {label}
    </Link>
  );
}
