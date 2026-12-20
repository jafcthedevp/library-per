import { describe, expect, it } from "vitest";

import {
  EMPTY_PICKER,
  MAX_QUOTES_PER_REQUEST,
  SELECTION_REASONS,
  addFragment,
  pickerItems,
  quoteCandidates,
  readCreateQuotesInput,
  readQuoteRef,
  selectedFragments,
  selectionFragment,
  toQuoteText,
  toggleFragment,
} from "@/features/studio/quote-picker-model";
import { STUDIO_MESSAGES } from "@/features/studio/studio-errors";

const CHAPTER_ID = "6f1c1f5e-1a2b-4c3d-8e9f-0a1b2c3d4e5f";

describe("toQuoteText", () => {
  it("quita todos los asteriscos, con pareja o sin ella, y los espacios de los extremos", () => {
    expect(toQuoteText("  Era **muy** tarde y *nadie* llamó.\n")).toBe(
      "Era muy tarde y nadie llamó.",
    );
    expect(toQuoteText("Un *asterisco suelto")).toBe("Un asterisco suelto");
  });

  it("conserva los espacios de dentro", () => {
    expect(toQuoteText("Uno  dos")).toBe("Uno  dos");
  });
});

describe("quoteCandidates", () => {
  it("ofrece los párrafos de hasta 280 caracteres sin marcas, en orden", () => {
    expect(
      quoteCandidates(
        [
          { kind: "heading", text: "I" },
          { kind: "paragraph", text: "Era **muy** tarde." },
          { kind: "scene-break" },
          { kind: "paragraph", text: "x".repeat(281) },
          { kind: "paragraph", text: "y".repeat(280) },
          { kind: "verse", lines: ["Primer verso", "segundo verso"] },
        ],
        [],
      ),
    ).toEqual([
      "Era muy tarde.",
      "y".repeat(280),
      "Primer verso\nsegundo verso",
    ]);
  });

  it("no ofrece los que ya son Quotes ni repite párrafos iguales", () => {
    expect(
      quoteCandidates(
        [
          { kind: "paragraph", text: "Uno." },
          { kind: "paragraph", text: "Dos." },
          { kind: "paragraph", text: "Dos." },
        ],
        ["Uno."],
      ),
    ).toEqual(["Dos."]);
  });

  it("cuenta los caracteres como la base (un emoji es uno)", () => {
    const text = "😀".repeat(280);
    expect(quoteCandidates([{ kind: "paragraph", text }], [])).toEqual([text]);
  });
});

describe("selectionFragment", () => {
  const text = "Era **muy** tarde.\n\nNadie llamó.";

  it("toma lo seleccionado sin marcas ni espacios de los extremos", () => {
    expect(selectionFragment(text, 3, 17)).toEqual({
      ok: true,
      text: "muy tarde",
    });
  });

  it("acepta la selección de derecha a izquierda", () => {
    expect(selectionFragment(text, 17, 3)).toEqual({
      ok: true,
      text: "muy tarde",
    });
  });

  it("sin selección (o solo espacios y marcas) explica qué hacer", () => {
    expect(selectionFragment(text, 4, 4)).toEqual({
      ok: false,
      reason: SELECTION_REASONS.empty,
    });
    expect(selectionFragment(text, 3, 6)).toEqual({
      ok: false,
      reason: SELECTION_REASONS.empty,
    });
  });

  it("no cruza de un párrafo a otro", () => {
    expect(selectionFragment(text, 4, 26)).toEqual({
      ok: false,
      reason: SELECTION_REASONS.acrossParagraphs,
    });
  });

  it("no pasa de 280 caracteres", () => {
    const long = "a".repeat(281);
    expect(selectionFragment(long, 0, 281)).toEqual({
      ok: false,
      reason: SELECTION_REASONS.tooLong,
    });
    expect(selectionFragment(long, 0, 280)).toEqual({
      ok: true,
      text: "a".repeat(280),
    });
  });
});

describe("estado del panel", () => {
  it("lista los párrafos y después lo añadido desde la selección", () => {
    const added = addFragment(EMPTY_PICKER, "muy tarde", []);
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    expect(pickerItems(["Uno.", "Dos."], added.state)).toEqual([
      "Uno.",
      "Dos.",
      "muy tarde",
    ]);
    expect(
      selectedFragments(["Uno.", "Dos.", "muy tarde"], added.state),
    ).toEqual(["muy tarde"]);
  });

  it("añadir un párrafo que ya está en la lista solo lo marca", () => {
    const added = addFragment(EMPTY_PICKER, "Dos.", []);
    if (!added.ok) throw new Error("debía añadirse");
    expect(pickerItems(["Uno.", "Dos."], added.state)).toEqual([
      "Uno.",
      "Dos.",
    ]);
    expect(added.state.checked).toEqual(["Dos."]);

    const again = addFragment(added.state, "Dos.", []);
    if (!again.ok) throw new Error("debía añadirse");
    expect(again.state).toEqual(added.state);
  });

  it("no añade un fragmento que ya es Quote", () => {
    expect(addFragment(EMPTY_PICKER, "Uno.", ["Uno."])).toEqual({
      ok: false,
      message: STUDIO_MESSAGES.duplicateQuote,
    });
  });

  it("marca y desmarca, y envía lo marcado en el orden de la lista", () => {
    const items = ["Uno.", "Dos.", "Tres."];
    let state = toggleFragment(EMPTY_PICKER, "Tres.");
    state = toggleFragment(state, "Uno.");
    expect(selectedFragments(items, state)).toEqual(["Uno.", "Tres."]);
    state = toggleFragment(state, "Uno.");
    expect(selectedFragments(items, state)).toEqual(["Tres."]);
  });

  it("lo marcado que ya no está en la lista no se envía", () => {
    const state = toggleFragment(EMPTY_PICKER, "Ya es Quote.");
    expect(selectedFragments(["Uno."], state)).toEqual([]);
  });
});

describe("readCreateQuotesInput", () => {
  it("normaliza los textos y quita los repetidos", () => {
    expect(
      readCreateQuotesInput({
        chapterId: CHAPTER_ID,
        texts: [" Era **muy** tarde. ", "Era muy tarde.", "Otro."],
      }),
    ).toEqual({
      ok: true,
      chapterId: CHAPTER_ID,
      texts: ["Era muy tarde.", "Otro."],
    });
  });

  it("rechaza lo que no tiene la forma esperada", () => {
    const malformed = {
      ok: false,
      message: STUDIO_MESSAGES.unknown["create-quotes"],
    };
    expect(readCreateQuotesInput(null)).toEqual(malformed);
    expect(readCreateQuotesInput({ chapterId: "x", texts: ["a"] })).toEqual(
      malformed,
    );
    expect(
      readCreateQuotesInput({ chapterId: CHAPTER_ID, texts: "a" }),
    ).toEqual(malformed);
    expect(
      readCreateQuotesInput({ chapterId: CHAPTER_ID, texts: [1] }),
    ).toEqual(malformed);
    expect(
      readCreateQuotesInput({
        chapterId: CHAPTER_ID,
        texts: Array.from(
          { length: MAX_QUOTES_PER_REQUEST + 1 },
          (_, index) => `Texto ${index}`,
        ),
      }),
    ).toEqual(malformed);
  });

  it("pide al menos un fragmento y de 1 a 280 caracteres cada uno", () => {
    expect(readCreateQuotesInput({ chapterId: CHAPTER_ID, texts: [] })).toEqual(
      {
        ok: false,
        message: STUDIO_MESSAGES.noFragments,
      },
    );
    expect(
      readCreateQuotesInput({ chapterId: CHAPTER_ID, texts: ["** **"] }),
    ).toEqual({ ok: false, message: STUDIO_MESSAGES.invalidQuote });
    expect(
      readCreateQuotesInput({
        chapterId: CHAPTER_ID,
        texts: ["a".repeat(281)],
      }),
    ).toEqual({ ok: false, message: STUDIO_MESSAGES.invalidQuote });
  });
});

describe("readQuoteRef", () => {
  it("acepta un id de Quote y rechaza lo demás", () => {
    expect(readQuoteRef({ quoteId: CHAPTER_ID })).toEqual({
      ok: true,
      quoteId: CHAPTER_ID,
    });
    const malformed = {
      ok: false,
      message: STUDIO_MESSAGES.unknown["delete-quote"],
    };
    expect(readQuoteRef({ quoteId: "no" })).toEqual(malformed);
    expect(readQuoteRef("x")).toEqual(malformed);
  });
});
