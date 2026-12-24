import { Link } from "@/components/ui/link";
import { cn } from "@/lib/cn";
import { getDictionary } from "@/lib/i18n/dictionary";
import { getPageLanguage } from "@/lib/i18n/page-language";
import { routes } from "@/lib/routes";
import { SITE_NAME } from "@/lib/site";
import { HeaderAccount } from "@/features/auth/header-account";
import { ThemeSelect } from "@/features/theme/theme-select";

interface SiteHeaderProps {
  /** Página del menú en la que se está, si es una de ellas. */
  current?: "books" | "quotes";
  /** Las páginas de acceso no ofrecen "Entrar". */
  showAccount?: boolean;
}

const linkClassName =
  "inline-flex min-h-11 items-center font-display text-xl no-underline hover:text-fg";

/** Cabecera del sitio: una línea con el menú en el centro, siempre a la vista. */
export async function SiteHeader({
  current,
  showAccount = true,
}: SiteHeaderProps) {
  const { header, theme } = await getDictionary(await getPageLanguage());
  return (
    <header className="sticky top-0 z-30 bg-canvas text-fg">
      <div className="mx-auto flex w-full max-w-[1320px] flex-wrap items-center justify-between gap-x-2 px-4 py-2 sm:px-8 md:grid md:grid-cols-[1fr_auto_1fr]">
        <nav
          aria-label={header.menu}
          className="flex items-center gap-4 sm:gap-9 md:col-start-2"
        >
          <Link
            href={routes.gallery()}
            className="inline-flex min-h-11 items-center font-display text-[32px] leading-none text-fg no-underline"
          >
            {SITE_NAME}
          </Link>
          <Link
            href={routes.gallery()}
            aria-current={current === "books" ? "page" : undefined}
            className={cn(
              linkClassName,
              current === "books" ? "text-fg" : "text-fg-soft",
            )}
          >
            {header.books}
          </Link>
          <Link
            href={routes.quotes()}
            aria-current={current === "quotes" ? "page" : undefined}
            className={cn(
              linkClassName,
              current === "quotes" ? "text-fg" : "text-fg-soft",
            )}
          >
            {header.quotes}
          </Link>
        </nav>
        <div className="flex items-center gap-1 justify-self-end">
          <ThemeSelect texts={theme} />
          {showAccount && <HeaderAccount />}
        </div>
      </div>
    </header>
  );
}
