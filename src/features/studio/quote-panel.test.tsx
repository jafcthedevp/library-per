import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";

import { ChapterDraftProvider } from "@/features/studio/chapter-draft";
import { ChapterEditor } from "@/features/studio/chapter-editor";
import type {
  SaveChapterInput,
  SaveChapterResult,
} from "@/features/studio/chapter-editor-model";
import {
  NO_CANDIDATES,
  NO_QUOTES,
  QuotePanel,
} from "@/features/studio/quote-panel";
import type {
  CreateQuotesInput,
  CreateQuotesResult,
  DeleteQuoteResult,
} from "@/features/studio/quote-picker-model";
import { SELECTION_REASONS } from "@/features/studio/quote-picker-model";

const CHAPTER_ID = "6f1c1f5e-1a2b-4c3d-8e9f-0a1b2c3d4e5f";
const QUOTE_ID = "0b6f4a2e-3c1d-4e5f-8a9b-0c1d2e3f4a5b";

function setup(overrides: Partial<ComponentProps<typeof QuotePanel>> = {}) {
  const create =
    vi.fn<(input: CreateQuotesInput) => Promise<CreateQuotesResult>>();
  const remove =
    vi.fn<(input: { quoteId: string }) => Promise<DeleteQuoteResult>>();
  const props: ComponentProps<typeof QuotePanel> = {
    chapterId: CHAPTER_ID,
    status: "publicado",
    candidates: ["Uno.", "Dos.", "Tres."],
    quotes: [],
    canUseSelection: false,
    create,
    remove,
    ...overrides,
  };
  const user = userEvent.setup();
  render(<QuotePanel {...props} />);
  return { user, create, remove };
}

const createButton = () =>
  screen.getByRole("button", { name: /Crear Quotes seleccionados/u });

describe("QuotePanel", () => {
  it("en un borrador explica que los Quotes se eligen al publicar", () => {
    setup({ status: "borrador" });
    expect(
      screen.getByText(
        "Los Quotes se eligen cuando el capítulo está publicado.",
      ),
    ).toBeVisible();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("crea exactamente los fragmentos marcados, en el orden de la lista", async () => {
    const { user, create } = setup();
    create.mockResolvedValue({ status: "created", count: 2 });
    expect(createButton()).toBeDisabled();
    expect(createButton()).toHaveTextContent("(0)");

    await user.click(screen.getByRole("checkbox", { name: "“Tres.”" }));
    await user.click(screen.getByRole("checkbox", { name: "“Uno.”" }));
    expect(createButton()).toHaveTextContent("(2)");
    await user.click(createButton());

    expect(create).toHaveBeenCalledWith({
      chapterId: CHAPTER_ID,
      texts: ["Uno.", "Tres."],
    });
    const notice = screen.getByRole("status");
    expect(notice).toHaveTextContent(
      "Se crearon 2 Quotes. Ya están en el feed.",
    );
    expect(notice).toHaveFocus();
    expect(screen.getByRole("checkbox", { name: "“Uno.”" })).not.toBeChecked();
  });

  it("si no se pudieron crear, lo dice y conserva lo marcado", async () => {
    const { user, create } = setup();
    create.mockResolvedValue({
      status: "failed",
      message: "Ese fragmento aún no está publicado.",
    });
    await user.click(screen.getByRole("checkbox", { name: "“Dos.”" }));
    await user.click(createButton());

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Ese fragmento aún no está publicado.");
    expect(alert).toHaveFocus();
    expect(screen.getByRole("checkbox", { name: "“Dos.”" })).toBeChecked();
  });

  it("sin párrafos disponibles ni Quotes, lo dice", () => {
    setup({ candidates: [] });
    expect(screen.getByText(NO_CANDIDATES)).toBeVisible();
    expect(screen.getByText(NO_QUOTES)).toBeVisible();
  });

  it("lista los Quotes del capítulo y avisa si su párrafo ya no está", () => {
    setup({
      quotes: [
        { id: QUOTE_ID, text: "Una frase.", fragmentMissing: true },
        {
          id: "1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f",
          text: "Otra.",
          fragmentMissing: false,
        },
      ],
    });
    expect(screen.getByText("“Una frase.”")).toBeVisible();
    expect(
      screen.getAllByText(
        "No encontramos este fragmento: el párrafo original se editó o se eliminó.",
      ),
    ).toHaveLength(1);
  });

  it("'Quitar' pide confirmación; cancelar devuelve el foco y confirmar lo quita", async () => {
    const { user, remove } = setup({
      quotes: [{ id: QUOTE_ID, text: "Una frase.", fragmentMissing: false }],
    });
    remove.mockResolvedValue({ status: "deleted" });

    await user.click(screen.getByRole("button", { name: "Quitar" }));
    expect(
      screen.getByText(
        "¿Quitar este Quote? Se borran sus Me gusta y comentarios.",
      ),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Cancelar" })).toHaveFocus();

    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.getByRole("button", { name: "Quitar" })).toHaveFocus();
    expect(remove).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Quitar" }));
    const strip = screen.getByRole("group", { name: /¿Quitar este Quote\?/u });
    await user.click(within(strip).getByRole("button", { name: "Quitar" }));

    expect(remove).toHaveBeenCalledWith({ quoteId: QUOTE_ID });
    const notice = screen.getByRole("status");
    expect(notice).toHaveTextContent("Quote quitado.");
    expect(notice).toHaveFocus();
  });
});

describe("QuotePanel con el editor", () => {
  const save = vi.fn<(input: SaveChapterInput) => Promise<SaveChapterResult>>();

  function renderWithEditor(text: string) {
    const create =
      vi.fn<(input: CreateQuotesInput) => Promise<CreateQuotesResult>>();
    const user = userEvent.setup();
    render(
      <ChapterDraftProvider
        chapterId={CHAPTER_ID}
        initialTitle="Capítulo 1"
        initialText={text}
        initialVersion="2026-12-19T23:55:56.123456+00:00"
        save={save}
      >
        <ChapterEditor />
        <QuotePanel
          chapterId={CHAPTER_ID}
          status="publicado"
          candidates={[]}
          quotes={[]}
          canUseSelection
          create={create}
          remove={vi.fn()}
        />
      </ChapterDraftProvider>,
    );
    const area = screen.getByLabelText("Texto del capítulo");
    if (!(area instanceof HTMLTextAreaElement)) {
      throw new Error("el texto del capítulo no es un textarea");
    }
    return { user, create, area };
  }

  function select(area: HTMLTextAreaElement, start: number, end: number) {
    area.setSelectionRange(start, end);
    fireEvent.select(area);
  }

  it("sin selección, 'Usar la selección' está deshabilitado con el motivo", () => {
    renderWithEditor("Era muy tarde.");
    const button = screen.getByRole("button", { name: "Usar la selección" });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription(SELECTION_REASONS.empty);
  });

  it("una selección de dos párrafos no se puede usar", () => {
    const { area } = renderWithEditor("Uno.\n\nDos.");
    select(area, 0, 10);
    expect(
      screen.getByRole("button", { name: "Usar la selección" }),
    ).toHaveAccessibleDescription(SELECTION_REASONS.acrossParagraphs);
  });

  it("añade el fragmento seleccionado, sin marcas, a la lista y marcado", async () => {
    const { user, create, area } = renderWithEditor("Era **muy** tarde.");
    create.mockResolvedValue({ status: "created", count: 1 });
    select(area, 4, 17);
    await user.click(screen.getByRole("button", { name: "Usar la selección" }));

    expect(screen.getByRole("checkbox", { name: "“muy tarde”" })).toBeChecked();
    await user.click(createButton());
    expect(create).toHaveBeenCalledWith({
      chapterId: CHAPTER_ID,
      texts: ["muy tarde"],
    });
  });
});
