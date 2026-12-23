"use client";

import { Link } from "@/components/ui/link";
import { Suspense, use, useLayoutEffect, useRef } from "react";
import { buttonClassName } from "@/components/ui/button-styles";
import { cn } from "@/lib/cn";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { fillText } from "@/lib/i18n/format";
import { SITE_NAME } from "@/lib/site";
import type { Viewer } from "@/lib/domain/types";
import { routes } from "@/lib/routes";

interface PublishControlProps {
  /** Citar con esta misma frase: adonde se vuelve después de entrar. */
  citeHref: string;
  /** Id del texto que explica por qué no se puede publicar, o `null` si se puede. */
  problemId: string | null;
  viewer: Promise<Viewer>;
  publishing: boolean;
  published: boolean;
  texts: Dictionary["cite"];
}

const publishClassName = cn(
  buttonClassName("primary"),
  "min-h-13 w-full text-[15px]",
);

/**
 * Botón de publicar de Citar. Sin sesión es un enlace a entrar y sin `@usuario`, a
 * completar la cuenta; los dos vuelven aquí con la misma frase. Al publicar deja su lugar
 * al aviso con el enlace al perfil.
 */
export function PublishControl(props: PublishControlProps) {
  const publishLabel = fillText(props.texts.publish, { site: SITE_NAME });
  if (props.problemId !== null) {
    return (
      <button
        type="button"
        disabled
        aria-describedby={props.problemId}
        className={publishClassName}
      >
        {publishLabel}
      </button>
    );
  }
  return (
    <Suspense
      fallback={
        <span className={cn(publishClassName, "opacity-70")}>
          {publishLabel}
        </span>
      }
    >
      <PublishForViewer {...props} />
    </Suspense>
  );
}

function PublishForViewer({
  citeHref,
  viewer: viewerPromise,
  publishing,
  published,
  texts,
}: PublishControlProps) {
  const viewer = use(viewerPromise);

  if (viewer.kind === "anonymous") {
    return (
      <Link href={routes.signIn(citeHref)} className={publishClassName}>
        {fillText(texts.signIn, { site: SITE_NAME })}
      </Link>
    );
  }
  if (viewer.username === null) {
    return (
      <Link
        href={routes.accountComplete(citeHref)}
        className={publishClassName}
      >
        {texts.completeAccount}
      </Link>
    );
  }
  if (published)
    return <PublishedNotice username={viewer.username} texts={texts} />;
  return (
    <button type="submit" disabled={publishing} className={publishClassName}>
      {publishing
        ? texts.publishing
        : fillText(texts.publish, { site: SITE_NAME })}
    </button>
  );
}

/** Ocupa el lugar del botón, que tenía el foco: el foco pasa aquí. */
function PublishedNotice({
  username,
  texts,
}: {
  username: string;
  texts: Dictionary["cite"];
}) {
  const noticeRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    noticeRef.current?.focus();
  }, []);
  return (
    <div
      ref={noticeRef}
      role="status"
      tabIndex={-1}
      className="flex min-h-[52px] flex-wrap items-center justify-center gap-x-3 rounded-2xl bg-success-wash px-4 text-[15px] text-success"
    >
      <span className="font-semibold">{texts.published}</span>{" "}
      <Link
        href={routes.profile(username)}
        className="inline-flex min-h-11 items-center font-semibold text-success underline"
      >
        {texts.seeProfile}
      </Link>
    </div>
  );
}
