import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { ModerationQueue } from "@/lib/domain/types";
import type { ModerationResult } from "@/features/moderation/moderation-model";
import {
  ModerationQueueView,
  type ModerateAction,
} from "@/features/moderation/moderation-queue";
import {
  moderationComment,
  moderationQuote,
  moderationThread,
} from "@/test/moderation";

const HIDDEN_ID = "0b6f6c1e-7a4b-4c1d-9a51-3f0c2b9d1a01";
const REPORTED_ID = "1c7a7d2f-8b5c-4d2e-8b62-4a1d3c0e2b11";
const THREAD_ID = "5d2a9e47-1c3b-4f8e-b6a0-7e9d4c2f1b02";

const hiddenComment = moderationComment({
  id: HIDDEN_ID,
  writer: { displayName: "Ana Pérez", username: "ana_p" },
  body: "Comentario oculto",
  citationText: "Una frase citada",
  place: { kind: "book" },
  hiddenAt: "2026-12-20T10:00:00Z",
  reportCount: 3,
});
const reportedThread = moderationThread({
  id: THREAD_ID,
  writer: { displayName: "Beto", username: null },
  topic: "Un tema",
  body: "El cuerpo del hilo",
  reportCount: 2,
});
const reportedReply = moderationComment({
  id: REPORTED_ID,
  writer: { displayName: "Carla", username: "carla" },
  body: "Una respuesta",
  isReply: true,
  place: { kind: "chapter", chapterNumber: 3 },
  reportCount: 1,
});

const QUEUE: ModerationQueue = {
  hidden: [hiddenComment],
  reported: [reportedThread, reportedReply],
  hasMore: false,
};

function moderateWith(result: ModerationResult) {
  return vi.fn<ModerateAction>().mockResolvedValue(result);
}

function renderQueue(queue: ModerationQueue, moderate: ModerateAction) {
  return render(<ModerationQueueView queue={queue} moderate={moderate} />);
}

describe("ModerationQueueView", () => {
  it("muestra ocultos y reportados con su contenido", () => {
    renderQueue(QUEUE, moderateWith({ status: "done" }));

    expect(
      screen.getByRole("heading", { level: 2, name: "Ocultos (1)" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Se ocultaron con 3 reportes. Nadie más los ve hasta que decidas.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Reportados (2)" }),
    ).toBeInTheDocument();

    const hidden = screen.getByRole("article", {
      name: "Comentario en Amor en Lima",
    });
    expect(
      within(hidden).getByRole("link", { name: "Comentario en Amor en Lima" }),
    ).toHaveAttribute("href", "/es/libros/amor-en-lima");
    expect(
      within(hidden).getByText("Oculto: no aparece en esa página."),
    ).toBeInTheDocument();
    expect(
      within(hidden).getByText(/^Ana Pérez · @ana_p · Escrito el/u),
    ).toBeInTheDocument();
    const dates = within(hidden).getAllByText(
      (_, element) => element?.tagName === "TIME",
    );
    expect(dates.map((date) => date.getAttribute("datetime"))).toEqual([
      hiddenComment.createdAt,
      hiddenComment.lastReportedAt,
    ]);
    expect(within(hidden).getByText("Una frase citada")).toBeInTheDocument();
    expect(within(hidden).getByText("Comentario oculto")).toBeInTheDocument();
    expect(
      within(hidden).getByText(/^3 reportes · el último el/u),
    ).toBeInTheDocument();
    expect(
      within(hidden).getByRole("button", {
        name: "Volver a mostrar el comentario de Ana Pérez",
      }),
    ).toBeInTheDocument();
    expect(
      within(hidden).queryByRole("button", { name: /^Descartar reportes/u }),
    ).not.toBeInTheDocument();

    const thread = screen.getByRole("article", {
      name: "Hilo en Amor en Lima",
    });
    expect(within(thread).getByText("Un tema")).toBeInTheDocument();
    expect(within(thread).getByText("El cuerpo del hilo")).toBeInTheDocument();
    expect(
      within(thread).queryByText("Oculto: no aparece en esa página."),
    ).not.toBeInTheDocument();
    expect(
      within(thread).getByRole("button", {
        name: "Descartar reportes del hilo de Beto",
      }),
    ).toBeInTheDocument();
    expect(
      within(thread).getByRole("button", { name: "Borrar el hilo de Beto" }),
    ).toBeInTheDocument();
  });

  it("un Quote muestra el fragmento, su nota y su lugar, y se puede borrar", async () => {
    const user = userEvent.setup();
    const quote = moderationQuote({ note: "Me quedé pensando." });
    const moderate = moderateWith({ status: "done" });
    renderQueue({ hidden: [], reported: [quote], hasMore: false }, moderate);

    const card = screen.getByRole("article", {
      name: "Quote de Amor en Lima · Capítulo 2",
    });
    expect(
      within(card).getByText("“Era muy tarde y nadie llamó.”"),
    ).toBeInTheDocument();
    expect(within(card).getByText(/Me quedé pensando\./u)).toHaveTextContent(
      "Nota: Me quedé pensando.",
    );

    await user.click(
      within(card).getByRole("button", { name: "Borrar el Quote de Carla" }),
    );
    await user.click(within(card).getByRole("button", { name: "Borrar" }));
    expect(moderate).toHaveBeenCalledWith({
      action: "delete",
      kind: "quote",
      id: quote.id,
    });
    expect(await screen.findByText("Quote borrado.")).toBeInTheDocument();
  });

  it("un Quote sin nota no la anuncia", () => {
    renderQueue(
      { hidden: [], reported: [moderationQuote()], hasMore: false },
      moderateWith({ status: "done" }),
    );
    expect(screen.queryByText(/Nota:/u)).not.toBeInTheDocument();
  });

  it("sin pendientes dice que no hay nada que revisar", () => {
    renderQueue(
      { hidden: [], reported: [], hasMore: false },
      moderateWith({ status: "done" }),
    );
    expect(screen.getByText("No hay nada que revisar.")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 2 })).not.toBeInTheDocument();
  });

  it("avisa cuando hay más elementos de los que se muestran", () => {
    renderQueue({ ...QUEUE, hasMore: true }, moderateWith({ status: "done" }));
    expect(
      screen.getByText(
        "Hay más elementos. Resuelve estos para ver los siguientes.",
      ),
    ).toBeInTheDocument();
  });

  it("volver a mostrar saca la tarjeta, lo anuncia y lleva el foco a la otra sección", async () => {
    const user = userEvent.setup();
    const moderate = moderateWith({ status: "done" });
    renderQueue(QUEUE, moderate);

    await user.click(
      screen.getByRole("button", {
        name: "Volver a mostrar el comentario de Ana Pérez",
      }),
    );

    expect(moderate).toHaveBeenCalledWith({
      action: "unhide",
      kind: "comment",
      id: HIDDEN_ID,
    });
    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(
        "Volvió a mostrarse.",
      );
    });
    expect(
      screen.queryByRole("article", { name: "Comentario en Amor en Lima" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: /^Ocultos/u }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Reportados (2)" }),
    ).toHaveFocus();
  });

  it("descartar reportes lleva el foco a la tarjeta siguiente de la sección", async () => {
    const user = userEvent.setup();
    const moderate = moderateWith({ status: "done" });
    renderQueue(QUEUE, moderate);

    await user.click(
      screen.getByRole("button", {
        name: "Descartar reportes del hilo de Beto",
      }),
    );

    expect(moderate).toHaveBeenCalledWith({
      action: "dismiss",
      kind: "thread",
      id: THREAD_ID,
    });
    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(
        "Reportes descartados.",
      );
    });
    expect(
      screen.getByRole("heading", { level: 2, name: "Reportados (1)" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        level: 3,
        name: "Respuesta en Amor en Lima · Capítulo 3",
      }),
    ).toHaveFocus();
  });

  it("borrar pide confirmar; cancelar devuelve el foco a Borrar", async () => {
    const user = userEvent.setup();
    const moderate = moderateWith({ status: "done" });
    renderQueue(QUEUE, moderate);

    await user.click(
      screen.getByRole("button", { name: "Borrar la respuesta de Carla" }),
    );
    expect(
      screen.getByRole("group", { name: "¿Borrar esta respuesta?" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancelar" })).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("group", { name: "¿Borrar esta respuesta?" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Borrar la respuesta de Carla" }),
    ).toHaveFocus();
    expect(moderate).not.toHaveBeenCalled();
  });

  it("borrar lo último lleva el foco al mensaje de la cola vacía", async () => {
    const user = userEvent.setup();
    const moderate = moderateWith({ status: "done" });
    renderQueue(
      { hidden: [], reported: [reportedThread], hasMore: false },
      moderate,
    );

    await user.click(
      screen.getByRole("button", { name: "Borrar el hilo de Beto" }),
    );
    expect(
      screen.getByRole("group", {
        name: "¿Borrar este hilo? También se borran sus respuestas.",
      }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Borrar" }));

    expect(moderate).toHaveBeenCalledWith({
      action: "delete",
      kind: "thread",
      id: THREAD_ID,
    });
    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent("Hilo borrado.");
    });
    expect(screen.getByText("No hay nada que revisar.")).toHaveFocus();
  });

  it("si ya no estaba pendiente, lo dice y saca la tarjeta", async () => {
    const user = userEvent.setup();
    renderQueue(QUEUE, moderateWith({ status: "gone" }));

    await user.click(
      screen.getByRole("button", {
        name: "Descartar reportes de la respuesta de Carla",
      }),
    );

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(
        "Ya no está pendiente.",
      );
    });
    expect(
      screen.queryByRole("article", {
        name: "Respuesta en Amor en Lima · Capítulo 3",
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 3, name: "Hilo en Amor en Lima" }),
    ).toHaveFocus();
  });

  it("un error se muestra en la tarjeta y la tarjeta se queda", async () => {
    const user = userEvent.setup();
    renderQueue(
      QUEUE,
      moderateWith({ status: "failed", message: "No puedes hacer esto." }),
    );

    await user.click(
      screen.getByRole("button", {
        name: "Volver a mostrar el comentario de Ana Pérez",
      }),
    );

    const card = screen.getByRole("article", {
      name: "Comentario en Amor en Lima",
    });
    expect(await within(card).findByRole("alert")).toHaveTextContent(
      "No puedes hacer esto.",
    );
    expect(screen.getByRole("status")).toHaveTextContent("");
    expect(
      within(card).getByRole("button", {
        name: "Volver a mostrar el comentario de Ana Pérez",
      }),
    ).toBeEnabled();
  });

  it("cuando llega la cola nueva del servidor, manda la del servidor", async () => {
    const user = userEvent.setup();
    const moderate = moderateWith({ status: "done" });
    const { rerender } = renderQueue(QUEUE, moderate);

    await user.click(
      screen.getByRole("button", {
        name: "Descartar reportes del hilo de Beto",
      }),
    );
    await waitFor(() => {
      expect(
        screen.queryByRole("article", { name: "Hilo en Amor en Lima" }),
      ).not.toBeInTheDocument();
    });

    // El hilo recibió otro reporte entre tanto: sigue pendiente según la base.
    rerender(
      <ModerationQueueView
        queue={{ hidden: [], reported: [reportedThread], hasMore: false }}
        moderate={moderate}
      />,
    );
    expect(
      screen.getByRole("article", { name: "Hilo en Amor en Lima" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("article", { name: "Comentario en Amor en Lima" }),
    ).not.toBeInTheDocument();
  });
});
