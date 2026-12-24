import { SiteHeader } from "@/components/layout/site-header";
import { QuotesFrame } from "@/features/quotes/quotes-frame";

/**
 * Marco de Quotes (spec 0010). `panel` es un hueco: al pulsar "Comentar" desde aquí, los
 * comentarios se abren en él sin salir de la página; con la dirección directa se muestra
 * la página completa. En móvil Quotes conserva su propia cabecera.
 */
export default function QuotesLayout({
  children,
  panel,
}: LayoutProps<"/[lang]/quotes">) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas text-fg">
      <div className="hidden lg:contents">
        <SiteHeader current="quotes" />
      </div>
      <QuotesFrame panel={panel}>{children}</QuotesFrame>
    </div>
  );
}
