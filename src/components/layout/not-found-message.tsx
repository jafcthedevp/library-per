import { buttonClassName } from "@/components/ui/button-styles";
import { Link } from "@/components/ui/link";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { routes } from "@/lib/routes";

/** El 404 del sitio, para una página de un idioma o para una dirección que no existe. */
export function NotFoundMessage({ texts }: { texts: Dictionary["notFound"] }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas px-8 text-center text-fg">
      <p className="text-[13px] tracking-[0.12em] text-accent uppercase">
        {texts.code}
      </p>
      <h1 className="font-display text-5xl">{texts.title}</h1>
      <p className="max-w-md text-fg-muted">{texts.description}</p>
      <Link href={routes.gallery()} className={buttonClassName("primary")}>
        {texts.back}
      </Link>
    </main>
  );
}
