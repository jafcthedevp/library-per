import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { limitedList, reader, thread } from "@/test/builders";
import { ThreadList } from "@/features/comments/thread-list";

describe("Lista de hilos", () => {
  it("sin hilos muestra el estado vacío sin invitar a una acción que no existe", () => {
    render(<ThreadList threads={limitedList([])} tone="dark" />);
    expect(screen.getByText("Todavía no hay hilos.")).toBeInTheDocument();
    const create = screen.getByRole("button", { name: "Abrir un hilo nuevo" });
    expect(create).toBeDisabled();
    expect(create).toHaveAttribute("title", "Disponible pronto");
  });

  it("muestra quién abrió cada hilo y sus respuestas", () => {
    render(
      <ThreadList
        threads={limitedList([
          thread("t-1", {
            topic: "El final",
            openedBy: reader("r-1", { displayName: "Ana" }),
            replyCount: 1,
          }),
        ])}
        tone="light"
      />,
    );
    expect(screen.getByText("El final")).toBeInTheDocument();
    expect(
      screen.getByText("Abierto por Ana · 1 respuesta"),
    ).toBeInTheDocument();
  });

  it("avisa cuando la lista se cortó en 50", () => {
    render(
      <ThreadList threads={limitedList([thread("t-1")], true)} tone="light" />,
    );
    expect(
      screen.getByText("Se muestran los 50 hilos más recientes."),
    ).toBeInTheDocument();
  });
});
