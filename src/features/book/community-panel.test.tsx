import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  NO_REACTIONS,
  comment,
  limitedList,
  reader,
  thread,
} from "@/test/builders";
import { communityValue } from "@/test/community";
import { renderSettled } from "@/test/render-settled";
import { CommunityPanel } from "@/features/book/community-panel";

vi.mock("next/navigation", () => ({
  usePathname: () => "/libros/mi-libro",
  useSearchParams: () => new URLSearchParams(),
}));

const threads = limitedList([
  thread("t-1", { topic: "¿Quién es el narrador?", replyCount: 2 }),
  thread("t-2", { topic: "Lugares reales", replyCount: 1 }),
]);

async function renderPanel(
  overrides: Partial<Parameters<typeof CommunityPanel>[0]> = {},
) {
  await renderSettled(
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
      community={communityValue()}
      {...overrides}
    />,
  );
}

describe("Panel de comunidad del libro", () => {
  it("muestra el número real de cada reacción, solo si hay alguna", async () => {
    await renderPanel({
      reactionCounts: { ...NO_REACTIONS, "Me encantó": 3 },
    });

    expect(
      screen.getByRole("button", { name: "Me encantó · 3" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Me hizo reír" }),
    ).toBeInTheDocument();
  });

  it("las reacciones quedan deshabilitadas hasta que exista la sesión", async () => {
    await renderPanel();

    for (const name of ["Me encantó", "Me hizo reír", "Me dejó pensando"]) {
      const button = screen.getByRole("button", { name });
      expect(button).toBeDisabled();
      expect(button).toHaveAttribute("title", "Disponible pronto");
    }
  });

  it("sin sesión la caja invita a entrar en lugar de fingir publicar", async () => {
    await renderPanel();

    expect(
      await screen.findByRole("link", { name: "Entra para comentar" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("textbox", { name: "Escribe un comentario" }),
    ).not.toBeInTheDocument();
  });

  it("alterna entre comentarios e hilos con las pestañas", async () => {
    const user = userEvent.setup();
    await renderPanel();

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
    await renderPanel();

    screen.getByRole("tab", { name: "Comentarios" }).focus();
    await user.keyboard("{ArrowRight}");

    const threadsTab = screen.getByRole("tab", { name: "Hilos" });
    expect(threadsTab).toHaveAttribute("aria-selected", "true");
    expect(threadsTab).toHaveFocus();
  });

  it("abre el hilo de un comentario con respuestas", async () => {
    const user = userEvent.setup();
    await renderPanel();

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

  it("sin comentarios muestra el estado vacío", async () => {
    await renderPanel({ comments: limitedList([]) });

    expect(screen.getByText("Todavía no hay comentarios.")).toBeInTheDocument();
  });
});
