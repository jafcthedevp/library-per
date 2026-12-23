import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  ChapterActions,
  EMPTY_CHAPTER_REASON,
} from "@/features/studio/chapter-actions";
import type {
  ChapterRef,
  DeleteChapterResult,
  DiscardChangesResult,
  PublishChapterResult,
} from "@/features/studio/chapter-actions-model";
import { ChapterDraftProvider } from "@/features/studio/chapter-draft";
import { ChapterEditor } from "@/features/studio/chapter-editor";
import type {
  SaveChapterInput,
  SaveChapterResult,
} from "@/features/studio/chapter-editor-model";
import type { ChapterStatus } from "@/lib/domain/types";

const replace = vi.fn<(href: string) => void>();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
}));

const CHAPTER_ID = "6f1c1f5e-1a2b-4c3d-8e9f-0a1b2c3d4e5f";
const V1 = "2026-12-19T23:55:56.123456+00:00";
const V2 = "2026-12-19T23:56:10.000001+00:00";
const V3 = "2026-12-19T23:57:00.5+00:00";
const CHANGED =
  "Este capítulo cambió en otra pestaña. Recarga para ver la última versión.";

const save = vi.fn<(input: SaveChapterInput) => Promise<SaveChapterResult>>();
const publish =
  vi.fn<(input: SaveChapterInput) => Promise<PublishChapterResult>>();
const discard = vi.fn<(input: ChapterRef) => Promise<DiscardChangesResult>>();
const remove = vi.fn<(input: ChapterRef) => Promise<DeleteChapterResult>>();

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  for (const mock of [save, publish, discard, remove, replace]) {
    mock.mockReset();
  }
  save.mockResolvedValue({ status: "saved", version: V3 });
});

afterEach(() => {
  vi.useRealTimers();
});

function renderChapter({
  status = "borrador",
  number = 2,
  isLastChapter = true,
  hasPendingChanges = false,
  text = "Primer párrafo.",
}: {
  status?: ChapterStatus;
  number?: number;
  isLastChapter?: boolean;
  hasPendingChanges?: boolean;
  text?: string;
} = {}) {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  render(
    <ChapterDraftProvider
      chapterId={CHAPTER_ID}
      initialTitle="Capítulo 2"
      initialText={text}
      initialVersion={V1}
      save={save}
    >
      <ChapterActions
        bookSlug="cartas-de-barranco"
        chapterNumber={number}
        status={status}
        isLastChapter={isLastChapter}
        hasPendingChanges={hasPendingChanges}
        publish={publish}
        discard={discard}
        remove={remove}
      />
      <ChapterEditor />
    </ChapterDraftProvider>,
  );
  return user;
}

const button = (name: string) => screen.getByRole("button", { name });
const textField = () => screen.getByLabelText("Texto del capítulo");

async function settle(): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
}

describe("ChapterActions", () => {
  it("confirma en línea con el foco en Cancelar y, al cancelar, vuelve al botón", async () => {
    const user = renderChapter();
    await user.click(button("Publicar capítulo"));

    expect(
      screen.getByRole("group", {
        name: "¿Publicar el capítulo 2? Los lectores lo verán.",
      }),
    ).toBeVisible();
    expect(button("Cancelar")).toHaveFocus();

    await user.click(button("Cancelar"));
    expect(button("Publicar capítulo")).toHaveFocus();
    expect(publish).not.toHaveBeenCalled();
  });

  it("publica lo que muestra el editor, aunque no se haya guardado, y avisa con el foco", async () => {
    publish.mockResolvedValue({ status: "published", version: V2 });
    const user = renderChapter({ text: "" });
    await user.type(textField(), "Texto recién escrito");
    await user.click(button("Publicar capítulo"));
    await user.click(button("Publicar"));
    await settle();

    expect(publish).toHaveBeenCalledWith({
      chapterId: CHAPTER_ID,
      title: "Capítulo 2",
      text: "Texto recién escrito",
      version: V1,
    });
    expect(
      screen.getByText("Capítulo publicado. Ya lo ven los lectores."),
    ).toHaveFocus();
    expect(screen.getByText("Guardado")).toBeVisible();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(save).not.toHaveBeenCalled();
  });

  it("un capítulo vacío no se publica y dice por qué", () => {
    renderChapter({ text: "" });
    expect(button("Publicar capítulo")).toBeDisabled();
    expect(screen.getByText(EMPTY_CHAPTER_REASON)).toBeVisible();
  });

  it("mientras publica, el editor queda en solo lectura", async () => {
    let finish: (result: PublishChapterResult) => void = () => undefined;
    publish.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const user = renderChapter();
    await user.click(button("Publicar capítulo"));
    await user.click(button("Publicar"));

    expect(textField()).toHaveAttribute("readonly");
    expect(screen.getByText("Publicando…")).toBeVisible();

    await act(async () => {
      finish({ status: "published", version: V2 });
    });
    expect(textField()).not.toHaveAttribute("readonly");
  });

  it("si falla, lo anuncia y el editor sigue como estaba", async () => {
    publish.mockResolvedValue({
      status: "failed",
      message: "No pudimos publicar. Inténtalo de nuevo.",
    });
    const user = renderChapter();
    await user.click(button("Publicar capítulo"));
    await user.click(button("Publicar"));
    await settle();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "No pudimos publicar. Inténtalo de nuevo.",
    );
    expect(screen.getByRole("alert")).toHaveFocus();
    expect(textField()).not.toHaveAttribute("readonly");
    expect(button("Publicar capítulo")).toBeEnabled();
  });

  it("sin respuesta del servidor también lo anuncia", async () => {
    publish.mockRejectedValue(new TypeError("Failed to fetch"));
    const user = renderChapter();
    await user.click(button("Publicar capítulo"));
    await user.click(button("Publicar"));
    await settle();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "No pudimos publicar. Inténtalo de nuevo.",
    );
  });

  it("si guardó pero no publicó, sigue guardando con la versión nueva", async () => {
    publish.mockResolvedValue({
      status: "not-published",
      version: V2,
      message: "Escribe algo antes de publicar.",
    });
    const user = renderChapter();
    await user.click(button("Publicar capítulo"));
    await user.click(button("Publicar"));
    await settle();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Escribe algo antes de publicar.",
    );

    await user.type(textField(), " Más.");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ version: V2 }));
  });

  it("un conflicto al publicar bloquea el editor", async () => {
    publish.mockResolvedValue({ status: "conflict", message: CHANGED });
    const user = renderChapter();
    await user.click(button("Publicar capítulo"));
    await user.click(button("Publicar"));
    await settle();

    expect(screen.getByRole("alert")).toHaveTextContent(CHANGED);
    expect(textField()).toHaveAttribute("readonly");
    expect(button("Publicar capítulo")).toBeDisabled();
  });

  it("un publicado con cambios ofrece publicarlos o descartarlos; descartar vuelve a lo publicado", async () => {
    discard.mockResolvedValue({
      status: "discarded",
      title: "Capítulo 2",
      text: "Versión publicada.",
      version: V2,
    });
    const user = renderChapter({
      status: "publicado",
      hasPendingChanges: true,
      text: "Cambio sin publicar.",
    });
    expect(button("Publicar cambios")).toBeEnabled();

    await user.click(button("Descartar cambios"));
    expect(
      screen.getByRole("group", {
        name: "¿Descartar los cambios? Vuelves a la versión publicada.",
      }),
    ).toBeVisible();
    await user.click(button("Descartar"));
    await settle();

    expect(discard).toHaveBeenCalledWith({
      chapterId: CHAPTER_ID,
      version: V1,
    });
    expect(textField()).toHaveValue("Versión publicada.");
    expect(
      screen.getByText("Cambios descartados. Vuelves a la versión publicada."),
    ).toHaveFocus();
  });

  it("un publicado sin cambios no ofrece publicar ni descartar", () => {
    renderChapter({ status: "publicado" });
    expect(
      screen.queryByRole("button", { name: /Publicar/u }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Descartar cambios" }),
    ).not.toBeInTheDocument();
  });

  it("borra el último borrador y abre el capítulo anterior sin dejarlo en el historial", async () => {
    remove.mockResolvedValue({ status: "deleted", previousChapterNumber: 1 });
    const user = renderChapter();
    await user.click(button("Borrar capítulo"));
    expect(
      screen.getByRole("group", {
        name: "¿Borrar el capítulo 2? No se puede deshacer.",
      }),
    ).toBeVisible();
    await user.click(button("Borrar"));
    await settle();

    expect(remove).toHaveBeenCalledWith({ chapterId: CHAPTER_ID, version: V1 });
    expect(replace).toHaveBeenCalledWith("/es/estudio/cartas-de-barranco/1");
  });

  it("el capítulo 1 y los que no son el último no se borran", () => {
    renderChapter({ number: 1 });
    expect(
      screen.queryByRole("button", { name: "Borrar capítulo" }),
    ).not.toBeInTheDocument();
  });
});
