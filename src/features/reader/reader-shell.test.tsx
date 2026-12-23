import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ReaderShell } from "@/features/reader/reader-shell";

function renderShell() {
  const { container } = render(
    <ReaderShell
      backHref="/libros/libro-01"
      bookTitle="Mi libro"
      position={3}
      totalChapters={5}
      progressPercent={40}
    >
      <p>Texto</p>
    </ReaderShell>,
  );
  const root = container.firstElementChild;
  if (!(root instanceof HTMLElement))
    throw new Error("Falta la raíz del lector");
  return root;
}

describe("Marco del lector", () => {
  it("muestra el progreso del capítulo", () => {
    renderShell();
    expect(
      screen.getByText("Capítulo 3 de 5 · 40 % leído"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Volver al libro" }),
    ).toHaveAttribute("href", "/es/libros/libro-01");
  });

  it("sigue el tema del sitio hasta que se elige otro para leer", async () => {
    const user = userEvent.setup();
    const root = renderShell();
    expect(root).not.toHaveAttribute("data-theme");

    await user.click(screen.getByRole("button", { name: "Modo claro" }));
    expect(root).toHaveAttribute("data-theme", "light");

    await user.click(screen.getByRole("button", { name: "Modo oscuro" }));
    expect(root).toHaveAttribute("data-theme", "dark");
    expect(screen.getByRole("button", { name: "Modo claro" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("cambia el tamaño de letra del texto", async () => {
    const user = userEvent.setup();
    const root = renderShell();
    expect(root.style.getPropertyValue("--reader-text-size")).toBe("20px");

    await user.click(
      screen.getByRole("button", { name: "Tamaño de letra: normal" }),
    );

    expect(root.style.getPropertyValue("--reader-text-size")).toBe("22px");
    expect(
      screen.getByRole("button", { name: "Tamaño de letra: grande" }),
    ).toBeInTheDocument();
  });
});
