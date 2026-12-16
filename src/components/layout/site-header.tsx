import Link from "next/link";
import { routes } from "@/lib/routes";
import { SITE_NAME } from "@/lib/site";

/** Cabecera de la galería (superficie oscura). */
export function SiteHeader() {
  return (
    <header className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4 px-8 py-6">
      <Link
        href={routes.gallery()}
        className="font-serif text-[30px] font-semibold text-snow no-underline"
      >
        {SITE_NAME}
      </Link>
      <nav aria-label="Principal" className="flex gap-7 text-[15px]">
        <a href="#libros" className="text-snow no-underline hover:text-white">
          Libros
        </a>
        <Link
          href={routes.quotes()}
          className="text-zinc-400 no-underline hover:text-white"
        >
          Quotes
        </Link>
        <a
          href="#sobre"
          className="text-zinc-400 no-underline hover:text-white"
        >
          Sobre mí
        </a>
      </nav>
      <SignInLink />
    </header>
  );
}

/**
 * Acceso de lectores. Deshabilitado hasta implementar la autenticación con
 * Supabase (docs/specs/0003-autenticacion.md).
 */
export function SignInLink() {
  return (
    <button
      type="button"
      disabled
      title="Disponible pronto"
      className="cursor-not-allowed rounded-full border border-zinc-700 bg-transparent px-5 py-3 text-sm text-snow"
    >
      Entrar
    </button>
  );
}
