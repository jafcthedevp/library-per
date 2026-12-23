import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { es } from "@/lib/i18n/dictionaries/es";
import { ReaderShell } from "@/features/reader/reader-shell";

const root = document.documentElement;

function clean() {
  localStorage.clear();
  delete root.dataset.readerTheme;
  delete root.dataset.readerSize;
}
beforeEach(clean);
afterEach(clean);

function renderShell() {
  return render(
    <ReaderShell
      bookSlug="libro-01"
      bookTitle="Mi libro"
      position={2}
      chapters={[
        { number: 1, title: "La casa", mark: "read" },
        { number: 2, title: "El viaje", mark: "current" },
      ]}
      texts={es.reader}
    >
      <p data-chapter-text>Texto</p>
    </ReaderShell>,
  );
}

describe("Marco del lector", () => {
  it("dice en qué capítulo se está y vuelve al libro", () => {
    renderShell();
    expect(screen.getByText(/Capítulo 2 de 2/u)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Volver al libro" }),
    ).toHaveAttribute("href", "/es/libros/libro-01");
  });

  it("el progreso sigue al texto", () => {
    renderShell();
    const place = (top: number) =>
      vi
        .spyOn(screen.getByText("Texto"), "getBoundingClientRect")
        .mockReturnValue(new DOMRect(0, top, 600, window.innerHeight + 1000));
    place(-500);
    act(() => void window.dispatchEvent(new Event("scroll")));
    expect(screen.getByText(/50 % leído/u)).toBeInTheDocument();
  });

  it("sigue el tema del sitio y recuerda el elegido para leer", async () => {
    const user = userEvent.setup();
    const { unmount } = renderShell();
    expect(root).not.toHaveAttribute("data-reader-theme");

    await user.click(screen.getByRole("button", { name: "Modo claro" }));
    expect(root).toHaveAttribute("data-reader-theme", "light");

    unmount();
    renderShell();
    await user.click(screen.getByRole("button", { name: "Modo oscuro" }));
    // Vuelve a ser el del sitio: ya no hay elección propia.
    expect(root).not.toHaveAttribute("data-reader-theme");
  });

  it("cambia el tamaño de letra y lo recuerda", async () => {
    const user = userEvent.setup();
    const { unmount } = renderShell();
    await user.click(
      screen.getByRole("button", { name: "Tamaño de letra: normal" }),
    );
    expect(root).toHaveAttribute("data-reader-size", "grande");

    unmount();
    renderShell();
    expect(
      screen.getByRole("button", { name: "Tamaño de letra: grande" }),
    ).toBeInTheDocument();
  });

  it("el índice se despliega desde la barra y Escape lo cierra", async () => {
    const user = userEvent.setup();
    renderShell();
    const button = screen.getByRole("button", { name: "Índice de capítulos" });
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();

    await user.click(button);
    const index = within(screen.getByRole("navigation"));
    expect(index.getByRole("link", { current: "page" })).toHaveTextContent(
      "Cap. 2 · El viaje",
    );
    expect(index.getByRole("link", { name: /La casa/u })).toHaveAttribute(
      "href",
      "/es/libros/libro-01/leer/1",
    );

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(button).toHaveFocus();
  });
});
