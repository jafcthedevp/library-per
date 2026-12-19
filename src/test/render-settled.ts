import { act, render, type RenderResult } from "@testing-library/react";
import type { ReactElement } from "react";

/**
 * Monta un componente que suspende (`use(promesa)` dentro de `<Suspense>`). Con React 19
 * el montaje debe ir en un `act` asíncrono: con el `render` síncrono, React nunca
 * reintenta el límite de Suspense al resolverse la promesa y la prueba ve el
 * marcador para siempre.
 */
export async function renderSettled(ui: ReactElement): Promise<RenderResult> {
  let result: RenderResult | undefined;
  await act(async () => {
    result = render(ui);
  });
  if (result === undefined) throw new Error("render no devolvió resultado");
  return result;
}
