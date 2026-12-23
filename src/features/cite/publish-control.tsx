"use client";

import { Link } from "@/components/ui/link";
import { Suspense, use, useLayoutEffect, useRef } from "react";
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
}

const PUBLISH_LABEL = `Publicar en ${SITE_NAME}`;

const publishClassName =
  "flex h-[52px] items-center justify-center rounded-full border-0 bg-fg px-5 text-center text-[15px] font-semibold text-canvas no-underline";

/**
 * Botón de publicar de Citar. Sin sesión es un enlace a entrar y sin `@usuario`, a
 * completar la cuenta; los dos vuelven aquí con la misma frase. Al publicar deja su lugar
 * al aviso con el enlace al perfil.
 */
export function PublishControl(props: PublishControlProps) {
  if (props.problemId !== null) {
    return (
      <button
        type="button"
        disabled
        aria-describedby={props.problemId}
        className={`${publishClassName} cursor-not-allowed opacity-70`}
      >
        {PUBLISH_LABEL}
      </button>
    );
  }
  return (
    <Suspense
      fallback={
        <span className={`${publishClassName} opacity-70`}>
          {PUBLISH_LABEL}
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
}: PublishControlProps) {
  const viewer = use(viewerPromise);

  if (viewer.kind === "anonymous") {
    return (
      <Link href={routes.signIn(citeHref)} className={publishClassName}>
        Entra para publicar en {SITE_NAME}
      </Link>
    );
  }
  if (viewer.username === null) {
    return (
      <Link
        href={routes.accountComplete(citeHref)}
        className={publishClassName}
      >
        Completa tu cuenta para publicar
      </Link>
    );
  }
  if (published) return <PublishedNotice username={viewer.username} />;
  return (
    <button
      type="submit"
      disabled={publishing}
      className={`${publishClassName} cursor-pointer disabled:cursor-wait disabled:opacity-70`}
    >
      {publishing ? "Publicando…" : PUBLISH_LABEL}
    </button>
  );
}

/** Ocupa el lugar del botón, que tenía el foco: el foco pasa aquí. */
function PublishedNotice({ username }: { username: string }) {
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
      <span className="font-semibold">Quote publicado.</span>{" "}
      <Link
        href={routes.profile(username)}
        className="inline-flex min-h-11 items-center font-semibold text-success underline"
      >
        Ver en tu perfil
      </Link>
    </div>
  );
}
