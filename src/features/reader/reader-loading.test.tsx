import { act, screen } from "@testing-library/react";
import { Suspense, use } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ReaderLoading } from "@/features/reader/reader-loading";
import { renderSettled } from "@/test/render-settled";

/** Un capítulo que tarda, con un Quote anclado y otro párrafo. */
async function openSlowChapter(): Promise<{ finish: () => Promise<void> }> {
  const { promise, resolve } = Promise.withResolvers<void>();
  function Chapter() {
    use(promise);
    return <p id="quote-q1">La frase citada.</p>;
  }
  await renderSettled(
    <Suspense fallback={<ReaderLoading />}>
      <Chapter />
    </Suspense>,
  );
  return {
    finish: () =>
      act(async () => {
        resolve();
        await promise;
      }),
  };
}

describe("ReaderLoading", () => {
  const scrollIntoView = vi.fn<(this: Element) => void>();

  beforeEach(() => {
    // jsdom no implementa scrollIntoView.
    Element.prototype.scrollIntoView = scrollIntoView;
    scrollIntoView.mockReset();
  });

  afterEach(() => {
    window.location.hash = "";
  });

  it("avisa de que el capítulo está cargando", async () => {
    const chapter = await openSlowChapter();
    expect(screen.getByText("Cargando…")).toBeInTheDocument();
    await chapter.finish();
    expect(screen.getByText("La frase citada.")).toBeInTheDocument();
    expect(screen.queryByText("Cargando…")).not.toBeInTheDocument();
  });

  it("al llegar el capítulo salta a la frase del enlace", async () => {
    window.location.hash = "#quote-q1";
    const chapter = await openSlowChapter();
    expect(scrollIntoView).not.toHaveBeenCalled();
    await chapter.finish();
    expect(scrollIntoView.mock.contexts).toEqual([
      screen.getByText("La frase citada."),
    ]);
  });

  it("sin destino, o si ya no existe, no mueve la página", async () => {
    await (await openSlowChapter()).finish();
    window.location.hash = "#quote-borrado";
    await (await openSlowChapter()).finish();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
