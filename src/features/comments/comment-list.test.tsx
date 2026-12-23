import { screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { comment, limitedList, reader } from "@/test/builders";
import { communityValue } from "@/test/community";
import { renderSettled } from "@/test/render-settled";
import { CommentList } from "@/features/comments/comment-list";
import { CommunityProvider } from "@/features/comments/community-context";

vi.mock("next/navigation", () => ({
  usePathname: () => "/es/libros/mi-libro",
  useSearchParams: () => new URLSearchParams(),
}));

/** La lista vive siempre dentro de la comunidad de su página. */
function render(element: ReactElement) {
  return renderSettled(
    <CommunityProvider value={communityValue()}>{element}</CommunityProvider>,
  );
}

describe("Lista de comentarios", () => {
  it("sin comentarios muestra el estado vacío", async () => {
    await render(<CommentList comments={limitedList([])} tone="light" />);
    expect(screen.getByText("Todavía no hay comentarios.")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("avisa cuando la lista se cortó en 50", async () => {
    await render(
      <CommentList
        comments={limitedList([comment("c-1")], true)}
        tone="dark"
      />,
    );
    expect(
      screen.getByText(
        "Se muestran 50 comentarios: los fijados y los más recientes.",
      ),
    ).toBeInTheDocument();
  });

  it("no muestra el aviso si están todos", async () => {
    await render(
      <CommentList comments={limitedList([comment("c-1")])} tone="dark" />,
    );
    expect(screen.queryByText(/Se muestran/u)).not.toBeInTheDocument();
  });

  it("marca un comentario editado con la hora de la edición", async () => {
    await render(
      <CommentList
        comments={limitedList([
          comment("c-1", { editedAt: "2026-12-14T20:05:00Z" }),
          comment("c-2"),
        ])}
        tone="light"
      />,
    );
    const marks = screen.getAllByText("editado");
    expect(marks).toHaveLength(1);
    const [mark] = marks;
    expect(mark).toHaveAttribute("dateTime", "2026-12-14T20:05:00Z");
    expect(mark).toHaveAttribute(
      "title",
      expect.stringMatching(/^Editado el 14 dic\.? 2026,? 15:05$/u),
    );
  });

  it("marca también una respuesta editada", async () => {
    await render(
      <CommentList
        comments={limitedList([
          comment("c-1", {
            replies: [comment("c-1-1", { editedAt: "2026-12-14T21:00:00Z" })],
          }),
        ])}
        tone="light"
        openFirstThread
      />,
    );
    expect(screen.getByText("editado")).toHaveAttribute(
      "dateTime",
      "2026-12-14T21:00:00Z",
    );
  });

  it("muestra de dónde viene una cita", async () => {
    await render(
      <CommentList
        comments={limitedList([
          comment("c-1", {
            citation: {
              text: "Una frase del libro",
              source: { bookNumber: 2, chapterNumber: 5 },
            },
          }),
        ])}
        tone="light"
      />,
    );
    expect(screen.getByText("“Una frase del libro”")).toBeInTheDocument();
    expect(screen.getByText("Libro 02 · Cap. 5")).toBeInTheDocument();
  });

  it("una cita de un capítulo que ya no es visible se muestra sin fuente", async () => {
    await render(
      <CommentList
        comments={limitedList([
          comment("c-1", { citation: { text: "Frase", source: null } }),
        ])}
        tone="light"
      />,
    );
    expect(screen.getByText("“Frase”")).toBeInTheDocument();
    expect(screen.queryByText(/Libro .* · Cap\./u)).not.toBeInTheDocument();
  });

  it("abre el primer hilo con respuestas cuando se pide", async () => {
    await render(
      <CommentList
        comments={limitedList([
          comment("c-1"),
          comment("c-2", {
            replies: [
              comment("c-2-1", {
                body: "Primera respuesta",
                author: reader("r-9"),
              }),
            ],
          }),
        ])}
        tone="light"
        openFirstThread
      />,
    );
    expect(
      screen.getByRole("button", { name: "Ocultar respuestas" }),
    ).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Primera respuesta")).toBeInTheDocument();
  });
});
