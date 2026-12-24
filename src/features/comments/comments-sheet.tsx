import { CloseIcon } from "@/components/ui/icons";
import { Link } from "@/components/ui/link";
import { deepCoverColor } from "@/lib/color";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { BookArt } from "@/features/book-art/book-art";
import {
  CommentsView,
  type CommentsViewProps,
} from "@/features/comments/comments-view";

interface CommentsSheetProps extends CommentsViewProps {
  texts: Dictionary["comments"];
  closeHref: string;
}

/** Las dos zonas de la página de comentarios, también mientras carga. */
export const commentsSheetClassNames = {
  frame:
    "mx-auto flex w-full max-w-[480px] flex-1 flex-col max-lg:min-h-dvh lg:grid lg:h-[calc(100dvh-84px)] lg:min-h-[480px] lg:max-w-none lg:flex-none lg:grid-cols-[minmax(0,1fr)_440px] lg:gap-4 lg:bg-transparent! lg:pt-1",
  section:
    "flex min-h-[650px] flex-1 flex-col rounded-t-[22px] bg-surface text-fg lg:min-h-0 lg:overflow-hidden lg:rounded-[40px] lg:border lg:border-line",
} as const;

/**
 * Página de comentarios e hilos. En escritorio, la frase sobre la imagen de su libro y un
 * panel de alto completo; en móvil, una hoja sobre el color del libro.
 */
export function CommentsSheet({
  texts,
  contextText,
  contextNotice,
  art,
  closeHref,
  ...view
}: CommentsSheetProps) {
  return (
    <main
      className={commentsSheetClassNames.frame}
      style={{ backgroundColor: deepCoverColor(art.coverColor) }}
    >
      <div
        data-theme="dark"
        data-active="true"
        className="group/art relative px-6 pt-[90px] pb-6 text-snow lg:flex lg:flex-col lg:justify-center lg:overflow-hidden lg:rounded-[40px] lg:bg-night lg:p-14"
      >
        <div className="max-lg:hidden">
          <BookArt source={art} />
          <div className="absolute inset-0 bg-linear-to-b from-black/50 to-black/70" />
        </div>
        <p
          lang="es"
          className="font-serif text-[22px] leading-[1.3] lg:relative lg:max-w-[720px] lg:text-[clamp(28px,2.9vw,40px)] lg:leading-[1.2] lg:text-pretty"
        >
          {contextText}
        </p>
        {contextNotice !== null && (
          <p className="mt-3 text-sm lg:relative">{contextNotice}</p>
        )}
      </div>

      <section
        aria-labelledby="comentarios-titulo"
        className={commentsSheetClassNames.section}
      >
        <div className="flex items-center justify-between px-4 pt-3 lg:px-6 lg:pt-5 lg:pb-2">
          <h1
            id="comentarios-titulo"
            className="text-[17px] font-semibold lg:font-display lg:text-[32px] lg:leading-tight lg:font-normal"
          >
            {texts.title}
          </h1>
          <Link
            href={closeHref}
            aria-label={texts.close}
            className="flex size-11 items-center justify-center rounded-full text-fg hover:bg-surface-strong"
          >
            <CloseIcon size={20} />
          </Link>
        </div>
        <CommentsView {...view} />
      </section>
    </main>
  );
}
