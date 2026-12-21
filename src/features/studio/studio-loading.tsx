import { LoadingText } from "@/components/ui/loading-text";
import { StudioHeader } from "@/features/studio/studio-header";

/**
 * Lo que se ve del Estudio mientras llegan la sesión y los borradores: la cabecera y una
 * hoja vacía. Cada página lo pone dentro de sí misma: el límite del layout ya está
 * montado al pasar de una pantalla del Estudio a otra y no volvería a mostrarse.
 */
export function StudioLoading() {
  return (
    <div className="flex min-h-screen flex-col bg-paper-studio font-sans text-ink">
      <StudioHeader>{null}</StudioHeader>
      <main className="flex flex-1 flex-col px-6 pt-5 pb-12">
        <div className="flex flex-1 justify-center rounded-2xl border border-sand-line bg-white px-6 py-10">
          <LoadingText className="text-ink-muted" />
        </div>
      </main>
    </div>
  );
}
