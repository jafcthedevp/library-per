import { describe, expect, it } from "vitest";

import {
  actionLabel,
  actionText,
  availableActions,
  deleteQuestion,
  doneMessage,
  focusAfterRemoval,
  itemHeading,
  itemHeadingId,
  itemHref,
  MODERATION_SECTION_IDS,
  moderationLinkText,
  readModerationRequest,
  reportCountLabel,
  writerLabel,
} from "@/features/moderation/moderation-model";
import {
  moderationComment,
  moderationQuote,
  moderationThread,
} from "@/test/moderation";

const ID = "0b6f6c1e-7a4b-4c1d-9a51-3f0c2b9d1a01";
const QUOTE_ID = "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c03";
const THREAD_ID = "5d2a9e47-1c3b-4f8e-b6a0-7e9d4c2f1b02";

describe("readModerationRequest", () => {
  it("acepta cada acción sobre un comentario o un hilo", () => {
    for (const action of ["unhide", "dismiss", "delete"] as const) {
      expect(readModerationRequest({ action, kind: "thread", id: ID })).toEqual(
        { action, target: { kind: "thread", id: ID } },
      );
    }
    expect(
      readModerationRequest({ action: "unhide", kind: "quote", id: ID }),
    ).toEqual({ action: "unhide", target: { kind: "quote", id: ID } });
  });

  it("rechaza lo que no tiene forma de petición", () => {
    expect(readModerationRequest(null)).toBeNull();
    expect(readModerationRequest("unhide")).toBeNull();
    expect(
      readModerationRequest({ action: "unhide", kind: "comment" }),
    ).toBeNull();
  });

  it("rechaza acciones, tipos e ids inválidos", () => {
    expect(
      readModerationRequest({ action: "hide", kind: "comment", id: ID }),
    ).toBeNull();
    expect(
      readModerationRequest({ action: "delete", kind: "profile", id: ID }),
    ).toBeNull();
    expect(
      readModerationRequest({ action: "delete", kind: "comment", id: "x" }),
    ).toBeNull();
    expect(
      readModerationRequest({ action: "delete", kind: "comment", id: 7 }),
    ).toBeNull();
  });
});

describe("itemHeading e itemHref", () => {
  it("comentario de un libro", () => {
    const item = moderationComment({ place: { kind: "book" } });
    expect(itemHeading(item)).toBe("Comentario en Amor en Lima");
    expect(itemHref(item)).toBe("/libros/amor-en-lima");
  });

  it("comentario y respuesta de un capítulo", () => {
    const item = moderationComment({
      place: { kind: "chapter", chapterNumber: 3 },
    });
    expect(itemHeading(item)).toBe("Comentario en Amor en Lima · Capítulo 3");
    expect(itemHref(item)).toBe("/libros/amor-en-lima/leer/3/comentarios");
    expect(itemHeading(moderationComment({ isReply: true }))).toBe(
      "Respuesta en Amor en Lima · Capítulo 3",
    );
  });

  it("comentario de un Quote", () => {
    const item = moderationComment({
      place: { kind: "quote", quoteId: QUOTE_ID },
    });
    expect(itemHeading(item)).toBe("Comentario en un Quote de Amor en Lima");
    expect(itemHref(item)).toBe(`/quotes/${QUOTE_ID}/comentarios`);
  });

  it("comentario de un hilo", () => {
    const item = moderationComment({
      place: { kind: "thread", threadId: THREAD_ID, threadTopic: "El final" },
    });
    expect(itemHeading(item)).toBe(
      "Comentario en el hilo «El final» de Amor en Lima",
    );
    expect(itemHref(item)).toBe(`/libros/amor-en-lima/hilos/${THREAD_ID}`);
  });

  it("un Quote lleva al capítulo que cita", () => {
    const item = moderationQuote({ chapterNumber: 2 });
    expect(itemHeading(item)).toBe("Quote de Amor en Lima · Capítulo 2");
    expect(itemHref(item)).toBe("/libros/amor-en-lima/leer/2");
  });

  it("un hilo lleva a su página", () => {
    const item = moderationThread({ id: THREAD_ID });
    expect(itemHeading(item)).toBe("Hilo en Amor en Lima");
    expect(itemHref(item)).toBe(`/libros/amor-en-lima/hilos/${THREAD_ID}`);
  });
});

describe("textos de la tarjeta", () => {
  it("quien escribió, con o sin @usuario", () => {
    expect(writerLabel(moderationComment())).toBe("Ana Pérez · @ana_p");
    expect(writerLabel(moderationThread())).toBe("Beto");
  });

  it("reportes en singular, plural y sin reportes", () => {
    expect(reportCountLabel(moderationComment({ reportCount: 1 }))).toBe(
      "1 reporte",
    );
    expect(reportCountLabel(moderationComment({ reportCount: 3 }))).toBe(
      "3 reportes",
    );
    expect(
      reportCountLabel(
        moderationComment({
          hiddenAt: "2026-12-20T10:00:00Z",
          reportCount: 0,
          lastReportedAt: null,
        }),
      ),
    ).toBe("Sin reportes vigentes");
  });
});

describe("acciones", () => {
  it("lo oculto se vuelve a mostrar; lo visible descarta reportes", () => {
    expect(
      availableActions(moderationComment({ hiddenAt: "2026-12-20T10:00:00Z" })),
    ).toEqual(["unhide", "delete"]);
    expect(availableActions(moderationComment())).toEqual([
      "dismiss",
      "delete",
    ]);
  });

  it("texto visible y nombre accesible", () => {
    expect(actionText("unhide")).toBe("Volver a mostrar");
    expect(actionText("dismiss")).toBe("Descartar reportes");
    expect(actionText("delete")).toBe("Borrar");
    expect(actionLabel("unhide", moderationComment())).toBe(
      "Volver a mostrar el comentario de Ana Pérez",
    );
    expect(actionLabel("dismiss", moderationThread())).toBe(
      "Descartar reportes del hilo de Beto",
    );
    expect(actionLabel("dismiss", moderationComment())).toBe(
      "Descartar reportes del comentario de Ana Pérez",
    );
    expect(actionLabel("dismiss", moderationComment({ isReply: true }))).toBe(
      "Descartar reportes de la respuesta de Ana Pérez",
    );
    expect(actionLabel("delete", moderationComment({ isReply: true }))).toBe(
      "Borrar la respuesta de Ana Pérez",
    );
    expect(actionLabel("unhide", moderationQuote())).toBe(
      "Volver a mostrar el Quote de Carla",
    );
    expect(actionLabel("dismiss", moderationQuote())).toBe(
      "Descartar reportes del Quote de Carla",
    );
    expect(actionLabel("delete", moderationQuote())).toBe(
      "Borrar el Quote de Carla",
    );
  });

  it("pregunta antes de borrar", () => {
    expect(deleteQuestion(moderationComment())).toBe(
      "¿Borrar este comentario? También se borran sus respuestas.",
    );
    expect(deleteQuestion(moderationComment({ isReply: true }))).toBe(
      "¿Borrar esta respuesta?",
    );
    expect(deleteQuestion(moderationThread())).toBe(
      "¿Borrar este hilo? También se borran sus respuestas.",
    );
    expect(deleteQuestion(moderationQuote())).toBe(
      "¿Borrar este Quote? También se borran sus Me gusta y comentarios.",
    );
  });

  it("mensaje al terminar", () => {
    expect(doneMessage("unhide", moderationComment())).toBe(
      "Volvió a mostrarse.",
    );
    expect(doneMessage("dismiss", moderationThread())).toBe(
      "Reportes descartados.",
    );
    expect(doneMessage("delete", moderationComment())).toBe(
      "Comentario borrado.",
    );
    expect(doneMessage("delete", moderationComment({ isReply: true }))).toBe(
      "Respuesta borrada.",
    );
    expect(doneMessage("delete", moderationThread())).toBe("Hilo borrado.");
    expect(doneMessage("delete", moderationQuote())).toBe("Quote borrado.");
  });
});

describe("focusAfterRemoval", () => {
  const a = moderationComment({ id: "a", hiddenAt: "2026-12-20T10:00:00Z" });
  const b = moderationThread({ id: "b", hiddenAt: "2026-12-20T09:00:00Z" });
  const c = moderationComment({ id: "c" });

  it("va a la siguiente de su sección", () => {
    expect(focusAfterRemoval({ hidden: [a, b], reported: [c] }, "a")).toBe(
      itemHeadingId(b),
    );
  });

  it("si era la última, a la anterior de su sección", () => {
    expect(focusAfterRemoval({ hidden: [a, b], reported: [c] }, "b")).toBe(
      itemHeadingId(a),
    );
  });

  it("si la sección se vacía, al título de la otra", () => {
    expect(focusAfterRemoval({ hidden: [a], reported: [c] }, "a")).toBe(
      MODERATION_SECTION_IDS.reported,
    );
    expect(focusAfterRemoval({ hidden: [a], reported: [c] }, "c")).toBe(
      MODERATION_SECTION_IDS.hidden,
    );
  });

  it("si no queda nada, al mensaje de la cola vacía", () => {
    expect(focusAfterRemoval({ hidden: [], reported: [c] }, "c")).toBe(
      MODERATION_SECTION_IDS.empty,
    );
  });

  it("un id que no está en la cola es un error", () => {
    expect(() => focusAfterRemoval({ hidden: [a], reported: [] }, "z")).toThrow(
      RangeError,
    );
  });
});

describe("moderationLinkText", () => {
  it("sin pendientes o sin conteo, solo el nombre", () => {
    expect(moderationLinkText(0)).toEqual({
      text: "Moderación",
      label: "Moderación",
    });
    expect(moderationLinkText(null)).toEqual({
      text: "Moderación",
      label: "Moderación",
    });
  });

  it("con pendientes, el número", () => {
    expect(moderationLinkText(3)).toEqual({
      text: "Moderación · 3",
      label: "Moderación, 3 pendientes",
    });
    expect(moderationLinkText(1).label).toBe("Moderación, 1 pendiente");
  });
});
