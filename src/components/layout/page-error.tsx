"use client";

import { useEffect } from "react";

import { buttonClassName } from "@/components/ui/button-styles";
import { Link } from "@/components/ui/link";
import { useErrorTexts } from "@/lib/i18n/language-context";
import { routes } from "@/lib/routes";

interface PageErrorProps {
  error: unknown;
  /** Vuelve a pedir la página. */
  retry: () => void;
}

/** Fallo al cargar una página. No muestra el mensaje interno: solo va a la consola. */
export function PageError({ error, retry }: PageErrorProps) {
  const texts = useErrorTexts();
  useEffect(() => {
    console.error("[página] no se pudo mostrar", error);
  }, [error]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-canvas px-6 text-center text-fg">
      <h1 className="font-display text-5xl">{texts.title}</h1>
      <p role="alert" className="max-w-md text-fg-muted">
        {texts.description}
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => retry()}
          className={buttonClassName("primary")}
        >
          {texts.retry}
        </button>
        <Link href={routes.gallery()} className={buttonClassName("secondary")}>
          {texts.back}
        </Link>
      </div>
    </main>
  );
}
