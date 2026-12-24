import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { es } from "@/lib/i18n/dictionaries/es";
import { CommentsPanel } from "@/features/comments/comments-panel";

const back = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ back }) }));

function Page({ open }: { open: boolean }) {
  return (
    <>
      <button type="button">Comentar</button>
      <button type="button">Otro</button>
      {open && (
        <CommentsPanel texts={es.comments}>
          <textarea aria-label="Escribe" />
        </CommentsPanel>
      )}
    </>
  );
}

function openPanel() {
  const { rerender } = render(<Page open={false} />);
  screen.getByRole("button", { name: "Comentar" }).focus();
  rerender(<Page open />);
  return { close: () => rerender(<Page open={false} />) };
}

describe("CommentsPanel", () => {
  afterEach(() => back.mockClear());

  it("al abrirse recibe el foco y al cerrarse lo devuelve", () => {
    const { close } = openPanel();
    expect(screen.getByRole("heading", { name: "Comentarios" })).toHaveFocus();
    close();
    expect(screen.getByRole("button", { name: "Comentar" })).toHaveFocus();
  });

  it("si el foco ya está en otro sitio, no lo quita", () => {
    const { close } = openPanel();
    screen.getByRole("button", { name: "Otro" }).focus();
    close();
    expect(screen.getByRole("button", { name: "Otro" })).toHaveFocus();
  });

  it("el botón y Escape vuelven atrás", async () => {
    const user = userEvent.setup();
    openPanel();
    await user.keyboard("{Escape}");
    await user.click(
      screen.getByRole("button", { name: "Cerrar comentarios" }),
    );
    expect(back).toHaveBeenCalledTimes(2);
  });

  it("Escape no tira un comentario a medio escribir", async () => {
    const user = userEvent.setup();
    openPanel();
    await user.type(screen.getByLabelText("Escribe"), "Hola{Escape}");
    expect(back).not.toHaveBeenCalled();
  });
});
