import { Link } from "@/components/ui/link";
import { routes } from "@/lib/routes";
import { HeaderAccount } from "@/features/auth/header-account";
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
      <HeaderAccount />
    </header>
  );
}
