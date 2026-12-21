"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { publicPathname, routes } from "@/lib/routes";

/** "Entrar" en la cabecera: al terminar se vuelve a la página actual. */
export function SignInLink() {
  const pathname = publicPathname(usePathname());
  return (
    <Link
      href={routes.signIn(pathname)}
      className="flex min-h-11 items-center rounded-full border border-zinc-700 px-5 text-sm text-snow no-underline hover:border-zinc-500"
    >
      Entrar
    </Link>
  );
}
