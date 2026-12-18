import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import {
  NO_REACTIONS,
  comment,
  limitedList,
  reader,
  thread,
} from "@/test/builders";
import { CommunityPanel } from "@/features/book/community-panel";

const threads = limitedList([
  thread("t-1", { topic: "¿Quién es el narrador?", replyCount: 2 }),
  thread("t-2", { topic: "Lugares reales", replyCount: 1 }),
]);

function renderPanel(
  overrides: Partial<Parameters<typeof CommunityPanel>[0]> = {},
) {
  render(
    <CommunityPanel
      comments={limitedList([
        comment("c-1", {
          body: "Qué final",
          replies: [
            comment("c-1-1", {
              body: "Respuesta del autor",
              author: reader("autor", { displayName: "Autor", isAuthor: true }),
            }),
          ],
        }),
      ])}
      threads={threads}
      reactionCounts={NO_REACTIONS}
      {...overrides}
    />,
  );
}

describe("Panel de comunidad del libro", () => {
  it("muestra el número real de cada reacción, solo si hay alguna", () => {
    renderPanel({
      reactionCounts: { ...NO_REACTIONS, "Me encantó": 3 },
    });

    expect(
      screen.getByRole("button", { name: "Me encantó · 3" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Me hizo reír" }),
    ).toBeInTheDocument();
  });

  it("las reacciones quedan deshabilitadas hasta que exista la sesión", () => {
    renderPanel();

    for (const name of ["Me encantó", "Me hizo reír", "Me dejó pensando"]) {
      const button = screen.getByRole("button", { name });
      expect(button).toBeDisabled();
      expect(button).toHaveAttribute("title", "Disponible pronto");
    }
  });

  it("la caja de comentario está deshabilitada y no finge publicar", () => {
    renderPanel();

    expect(screen.getByLabelText("Escribe un comentario")).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Enviar comentario" }),
    ).toBeDisabled();
  });

  it("alterna entre comentarios e hilos con las pestañas", async () => {
    const user = userEvent.setup();
    renderPanel();

    expect(screen.getByRole("tab", { name: "Comentarios" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await user.click(screen.getByRole("tab", { name: "Hilos" }));

    const panel = screen.getByRole("tabpanel");
    for (const item of threads.items) {
      expect(within(panel).getByText(item.topic)).toBeInTheDocument();
    }
  });

  it("las flechas del teclado mueven la pestaña seleccionada", async () => {
    const user = userEvent.setup();
    renderPanel();

    screen.getByRole("tab", { name: "Comentarios" }).focus();
    await user.keyboard("{ArrowRight}");

    const threadsTab = screen.getByRole("tab", { name: "Hilos" });
    expect(threadsTab).toHaveAttribute("aria-selected", "true");
    expect(threadsTab).toHaveFocus();
  });

  it("abre el hilo de un comentario con respuestas", async () => {
    const user = userEvent.setup();
    renderPanel();

    const toggle = screen.getByRole("button", {
      name: "Ver hilo · 1 respuesta",
    });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await user.click(toggle);

    expect(
      screen.getByRole("button", { name: "Ocultar hilo" }),
    ).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Respuesta del autor")).toBeInTheDocument();
  });

  it("sin comentarios muestra el estado vacío", () => {
    renderPanel({ comments: limitedList([]) });

    expect(screen.getByText("Todavía no hay comentarios.")).toBeInTheDocument();
  });
});
