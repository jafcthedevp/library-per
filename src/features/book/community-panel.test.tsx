import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { comments, emptyReactionCounts, threads } from "@/lib/data/fixtures";
import { CommunityPanel } from "@/features/book/community-panel";

function renderPanel() {
  render(
    <CommunityPanel
      comments={comments}
      threads={threads}
      reactionCounts={emptyReactionCounts}
    />,
  );
}

describe("Panel de comunidad del libro", () => {
  it("marca y desmarca una reacción sumando la propia", async () => {
    const user = userEvent.setup();
    renderPanel();

    await user.click(screen.getByRole("button", { name: "Me encantó" }));
    const selected = screen.getByRole("button", { name: "Me encantó · 1" });
    expect(selected).toHaveAttribute("aria-pressed", "true");

    await user.click(selected);
    expect(screen.getByRole("button", { name: "Me encantó" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("solo permite una reacción a la vez", async () => {
    const user = userEvent.setup();
    renderPanel();

    await user.click(screen.getByRole("button", { name: "Me encantó" }));
    await user.click(screen.getByRole("button", { name: "Me hizo reír" }));

    expect(screen.getByRole("button", { name: "Me encantó" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(
      screen.getByRole("button", { name: "Me hizo reír · 1" }),
    ).toHaveAttribute("aria-pressed", "true");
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
    for (const thread of threads) {
      expect(within(panel).getByText(thread.topic)).toBeInTheDocument();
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
      name: "Ver hilo · 2 respuestas",
    });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await user.click(toggle);

    expect(
      screen.getByRole("button", { name: "Ocultar hilo" }),
    ).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("[Respuesta del autor]")).toBeInTheDocument();
  });

  it("publica un comentario válido y limpia el campo", async () => {
    const user = userEvent.setup();
    renderPanel();

    const input = screen.getByLabelText("Escribe un comentario");
    await user.type(input, "  Qué capítulo tan bueno  ");
    await user.click(screen.getByRole("button", { name: "Enviar comentario" }));

    expect(screen.getByText("Qué capítulo tan bueno")).toBeInTheDocument();
    expect(input).toHaveValue("");
  });

  it("no publica un comentario vacío y muestra el error", async () => {
    const user = userEvent.setup();
    renderPanel();
    const before = screen.getAllByRole("article").length;

    await user.click(screen.getByRole("button", { name: "Enviar comentario" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Escribe algo antes de enviar.",
    );
    expect(screen.getByLabelText("Escribe un comentario")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(screen.getAllByRole("article")).toHaveLength(before);
  });
});
