import Link from "next/link";
import { routes } from "@/lib/routes";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-night px-8 text-center text-snow">
      <p className="text-[13px] tracking-[0.12em] text-rose uppercase">
        Error 404
      </p>
      <h1 className="font-serif text-5xl font-normal">Esta página no existe</h1>
      <p className="max-w-md text-zinc-400">
        Puede que el libro o el capítulo ya no esté publicado, o que ese perfil
        haya cambiado de @usuario.
      </p>
      <Link
        href={routes.gallery()}
        className="rounded-full bg-snow px-5 py-3 text-sm font-semibold text-night no-underline"
      >
        Volver a la galería
      </Link>
    </main>
  );
}
