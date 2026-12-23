import { Link } from "@/components/ui/link";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { routes } from "@/lib/routes";

/** El 404 del sitio, para una página de un idioma o para una dirección que no existe. */
export function NotFoundMessage({ texts }: { texts: Dictionary["notFound"] }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-night px-8 text-center text-snow">
      <p className="text-[13px] tracking-[0.12em] text-rose uppercase">
        {texts.code}
      </p>
      <h1 className="font-serif text-5xl font-normal">{texts.title}</h1>
      <p className="max-w-md text-zinc-400">{texts.description}</p>
      <Link
        href={routes.gallery()}
        className="rounded-full bg-snow px-5 py-3 text-sm font-semibold text-night no-underline"
      >
        {texts.back}
      </Link>
    </main>
  );
}
