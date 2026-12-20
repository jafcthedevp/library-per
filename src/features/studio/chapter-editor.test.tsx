import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ChapterDraftProvider } from "@/features/studio/chapter-draft";
import {
  ChapterEditor,
  FORMATTING_MARKS_WARNING,
} from "@/features/studio/chapter-editor";
import type {
  SaveChapterInput,
  SaveChapterResult,
} from "@/features/studio/chapter-editor-model";

const CHAPTER_ID = "6f1c1f5e-1a2b-4c3d-8e9f-0a1b2c3d4e5f";
const V1 = "2026-12-19T23:55:56.123456+00:00";
const V2 = "2026-12-19T23:56:10.000001+00:00";
const V3 = "2026-12-19T23:57:00.5+00:00";

const save = vi.fn<(input: SaveChapterInput) => Promise<SaveChapterResult>>();

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  save.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

function renderEditor(text = "Primer párrafo.") {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  const view = render(
    <ChapterDraftProvider
      chapterId={CHAPTER_ID}
      initialTitle="Capítulo 1"
      initialText={text}
      initialVersion={V1}
      save={save}
    >
      <ChapterEditor />
    </ChapterDraftProvider>,
  );
  return { user, ...view };
}

const titleField = () => screen.getByLabelText("Título del capítulo");
function textField(): HTMLTextAreaElement {
  const field = screen.getByLabelText("Texto del capítulo");
  if (!(field instanceof HTMLTextAreaElement)) {
    throw new Error("el texto del capítulo no es un textarea");
  }
  return field;
}
const saveStatus = () => screen.getByRole("status");

async function wait(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

function deferred() {
  let resolve: (result: SaveChapterResult) => void = () => undefined;
  const promise = new Promise<SaveChapterResult>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("ChapterEditor", () => {
  it("abre el título y el texto guardados, con el recuento y 'Guardado'", () => {
    renderEditor("Hola mundo.\n\n* * *\n\nAdiós.");
    expect(titleField()).toHaveValue("Capítulo 1");
    expect(textField()).toHaveValue("Hola mundo.\n\n* * *\n\nAdiós.");
    expect(saveStatus()).toHaveTextContent("Guardado");
    expect(screen.getByText("3 palabras · 1 min de lectura")).toBeVisible();
    expect(screen.getByRole("button", { name: "Negrita" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Cursiva" })).toBeEnabled();
  });

  it("guarda 1 s después de la última tecla, con la versión que vio", async () => {
    save.mockResolvedValue({ status: "saved", version: V2 });
    const { user } = renderEditor("");
    await user.type(textField(), "Una línea nueva");

    expect(saveStatus()).toHaveTextContent("Sin guardar");
    expect(screen.getByText("3 palabras · 1 min de lectura")).toBeVisible();
    await wait(500);
    expect(save).not.toHaveBeenCalled();

    await wait(500);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith({
      chapterId: CHAPTER_ID,
      title: "Capítulo 1",
      text: "Una línea nueva",
      version: V1,
    });
    expect(saveStatus()).toHaveTextContent("Guardado");
  });

  it("muestra 'Guardando…' y guarda después lo escrito mientras tanto, con la versión nueva", async () => {
    const first = deferred();
    save
      .mockReturnValueOnce(first.promise)
      .mockResolvedValueOnce({ status: "saved", version: V3 });
    const { user } = renderEditor("");
    await user.type(textField(), "Uno");
    await wait(1000);
    expect(saveStatus()).toHaveTextContent("Guardando…");

    await user.type(textField(), " dos");
    await wait(1000);
    expect(save).toHaveBeenCalledTimes(1);

    await act(async () => {
      first.resolve({ status: "saved", version: V2 });
    });
    expect(saveStatus()).toHaveTextContent("Sin guardar");
    await wait(1000);
    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith(
      expect.objectContaining({ text: "Uno dos", version: V2 }),
    );
    expect(saveStatus()).toHaveTextContent("Guardado");
  });

  it("si falla, ofrece reintentar con lo último escrito", async () => {
    save
      .mockResolvedValueOnce({
        status: "failed",
        message: "No se pudo guardar.",
      })
      .mockResolvedValueOnce({ status: "saved", version: V2 });
    const { user } = renderEditor("");
    await user.type(textField(), "Texto");
    await wait(1000);
    expect(saveStatus()).toHaveTextContent("No se pudo guardar.");

    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    await wait(0);
    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith(
      expect.objectContaining({ text: "Texto", version: V1 }),
    );
    expect(saveStatus()).toHaveTextContent("Guardado");
    expect(
      screen.queryByRole("button", { name: "Reintentar" }),
    ).not.toBeInTheDocument();
  });

  it("sin respuesta del servidor también ofrece reintentar", async () => {
    save.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const { user } = renderEditor("");
    await user.type(textField(), "Texto");
    await wait(1000);
    expect(saveStatus()).toHaveTextContent("No se pudo guardar.");
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeVisible();
  });

  it("si otra pestaña cambió el capítulo, deja de guardar y bloquea los campos", async () => {
    save.mockResolvedValueOnce({
      status: "conflict",
      message:
        "Este capítulo cambió en otra pestaña. Recarga para ver la última versión.",
    });
    const { user } = renderEditor("");
    await user.type(textField(), "Texto");
    await wait(1000);

    expect(saveStatus()).toHaveTextContent(
      "Este capítulo cambió en otra pestaña. Recarga para ver la última versión.",
    );
    expect(textField()).toHaveAttribute("readonly");
    expect(titleField()).toHaveAttribute("readonly");
    expect(screen.getByRole("button", { name: "Diálogo" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Negrita" })).toBeDisabled();

    await user.type(textField(), " más");
    await wait(2000);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("un título vacío se marca y no se guarda hasta corregirlo", async () => {
    save.mockResolvedValue({ status: "saved", version: V2 });
    const { user } = renderEditor();
    await user.clear(titleField());
    await wait(2000);

    expect(save).not.toHaveBeenCalled();
    expect(titleField()).toHaveAttribute("aria-invalid", "true");
    expect(titleField()).toHaveAccessibleDescription("Escribe un título.");
    expect(saveStatus()).toHaveTextContent(
      "Sin guardar: revisa los campos marcados.",
    );

    await user.type(titleField(), "La carta");
    await wait(1000);
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ title: "La carta" }),
    );
  });

  it("'Diálogo' pone la raya al inicio de la línea y devuelve el foco al texto", async () => {
    const { user } = renderEditor("Hola —dijo.");
    const area = textField();
    await user.click(area);
    area.setSelectionRange(4, 4);
    await user.click(screen.getByRole("button", { name: "Diálogo" }));

    expect(area).toHaveValue("— Hola —dijo.");
    expect(area).toHaveFocus();
    expect(area).toHaveProperty("selectionStart", 6);
  });

  it("'Separador de escena' inserta * * * en el cursor", async () => {
    const { user } = renderEditor("Antes.");
    const area = textField();
    await user.click(area);
    area.setSelectionRange(6, 6);
    await user.click(
      screen.getByRole("button", { name: "Separador de escena" }),
    );

    expect(area).toHaveValue("Antes.\n\n* * *\n\n");
    expect(area).toHaveFocus();
    expect(saveStatus()).toHaveTextContent("Sin guardar");
  });

  it("'Negrita' rodea la selección, la mantiene y devuelve el foco al texto", async () => {
    save.mockResolvedValue({ status: "saved", version: V2 });
    const { user } = renderEditor("Era muy tarde.");
    const area = textField();
    await user.click(area);
    area.setSelectionRange(4, 7);
    await user.click(screen.getByRole("button", { name: "Negrita" }));

    expect(area).toHaveValue("Era **muy** tarde.");
    expect(area).toHaveFocus();
    expect(area).toHaveProperty("selectionStart", 6);
    expect(area).toHaveProperty("selectionEnd", 9);
    expect(saveStatus()).toHaveTextContent("Sin guardar");

    await user.click(screen.getByRole("button", { name: "Negrita" }));
    expect(area).toHaveValue("Era muy tarde.");
  });

  it("'Cursiva' sin selección inserta la pareja con el cursor en medio", async () => {
    const { user } = renderEditor("Era tarde.");
    const area = textField();
    await user.click(area);
    area.setSelectionRange(4, 4);
    await user.click(screen.getByRole("button", { name: "Cursiva" }));

    expect(area).toHaveValue("Era **tarde.");
    expect(area).toHaveFocus();
    expect(area).toHaveProperty("selectionStart", 5);
    expect(area).toHaveProperty("selectionEnd", 5);
  });

  it("avisa de las marcas que el lector no interpreta sin cambiar el texto", () => {
    renderEditor("Un texto con __subrayado__ pegado.");
    expect(textField()).toHaveAccessibleDescription(FORMATTING_MARKS_WARNING);
    expect(textField()).toHaveValue("Un texto con __subrayado__ pegado.");
  });

  it("no avisa por la negrita y la cursiva con asteriscos", () => {
    renderEditor("Un texto con **negrita** y *cursiva*.");
    expect(
      screen.queryByText(FORMATTING_MARKS_WARNING),
    ).not.toBeInTheDocument();
  });

  it("al desmontarse con cambios a la espera, los guarda", async () => {
    save.mockResolvedValue({ status: "saved", version: V2 });
    const { user, unmount } = renderEditor("");
    await user.type(textField(), "Último");
    unmount();
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ text: "Último" }),
    );
  });

  it("con cambios sin guardar, el navegador pregunta antes de salir", async () => {
    save.mockResolvedValue({ status: "saved", version: V2 });
    const { user } = renderEditor("");
    const clean = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(clean);
    expect(clean.defaultPrevented).toBe(false);

    await user.type(textField(), "Algo");
    const dirty = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(dirty);
    expect(dirty.defaultPrevented).toBe(true);

    await wait(1000);
    const saved = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(saved);
    expect(saved.defaultPrevented).toBe(false);
  });
});
