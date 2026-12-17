import { describe, expect, it } from "vitest";

import {
  isSameTitle,
  normalizeSpaces,
  toSentenceCase,
  unwrapHardBreaks,
} from "@/lib/classics/text";

const LONG =
  "una línea larga que llega casi al margen derecho de la página impresa";

describe("normalizeSpaces", () => {
  it("colapsa espacios, saltos y espacios no separables", () => {
    expect(normalizeSpaces("  hola  \n mundo ")).toBe("hola mundo");
  });

  it("quita los caracteres invisibles de la transcripción", () => {
    expect(normalizeSpaces("\u200B")).toBe("");
    expect(normalizeSpaces("pala\u00ADbra\u2060 y\uFEFF más")).toBe(
      "palabra y más",
    );
  });
});

describe("unwrapHardBreaks", () => {
  it("une las líneas de un mismo párrafo", () => {
    expect(unwrapHardBreaks(`${LONG}\n${LONG}\ny termina aquí.`)).toEqual([
      `${LONG} ${LONG} y termina aquí.`,
    ]);
  });

  it("empieza un párrafo nuevo tras una línea corta que cierra oración", () => {
    expect(unwrapHardBreaks(`${LONG}\nfin corto.\n${LONG}\n${LONG}`)).toEqual([
      `${LONG} fin corto.`,
      `${LONG} ${LONG}`,
    ]);
  });

  it("no corta en una oración que termina en una línea larga", () => {
    const longEnding = `${LONG} punto.`;
    expect(unwrapHardBreaks(`${longEnding}\n${LONG}`)).toEqual([
      `${longEnding} ${LONG}`,
    ]);
  });

  it("cada línea de diálogo empieza un párrafo", () => {
    expect(
      unwrapHardBreaks(
        `${LONG}\n–¡Roberto, Roberto!\n–¿Y la higuerilla? –dijo.`,
      ),
    ).toEqual([LONG, "–¡Roberto, Roberto!", "–¿Y la higuerilla? –dijo."]);
  });

  it("une palabras cortadas con guion al final de la línea", () => {
    expect(unwrapHardBreaks(`${LONG} pala-\nbra final.`)).toEqual([
      `${LONG} palabra final.`,
    ]);
  });

  it("ignora líneas vacías y devuelve vacío para texto vacío", () => {
    expect(unwrapHardBreaks("\n  \n")).toEqual([]);
  });
});

describe("toSentenceCase", () => {
  it("pasa a tipo oración los títulos en mayúsculas", () => {
    expect(
      toSentenceCase("SI HAY MUCHOS MUNDOS. TRATA DE LAS CINCO ZONAS"),
    ).toBe("Si hay muchos mundos. Trata de las cinco zonas");
  });

  it("respeta los títulos que ya tienen minúsculas", () => {
    expect(toSentenceCase("Don Dimas de la Tijereta")).toBe(
      "Don Dimas de la Tijereta",
    );
  });

  it("conserva tildes y eñes", () => {
    expect(toSentenceCase("ÁGAPE Y ÑANDÚ")).toBe("Ágape y ñandú");
  });

  it("deja en mayúsculas el número romano que abre el título", () => {
    expect(toSentenceCase("IV")).toBe("IV");
    expect(toSentenceCase("XIV. LA CASA DE PILATOS")).toBe(
      "XIV. La casa de pilatos",
    );
    expect(toSentenceCase("MIL NOCHES")).toBe("Mil noches");
  });
});

describe("isSameTitle", () => {
  it("ignora mayúsculas, tildes y puntuación", () => {
    expect(isSameTitle("NOSTALGIAS IMPERIALES", "Nostalgias imperiales")).toBe(
      true,
    );
    expect(isSameTitle("¡Pues bonita soy yo!", "PUES BONITA SOY YO")).toBe(
      true,
    );
    expect(isSameTitle("Oración del camino", "ORACION DEL CAMINO")).toBe(true);
  });

  it("tolera una errata menor de la transcripción", () => {
    expect(isSameTitle("TERCETO AUTOOCTONO", "Terceto autóctono")).toBe(true);
  });

  it("distingue títulos diferentes", () => {
    expect(isSameTitle("I", "El Nazareno")).toBe(false);
    expect(isSameTitle("SI HAY MUCHOS MUNDOS", "I")).toBe(false);
    expect(isSameTitle("Mayo", "Mayo de 1918")).toBe(false);
  });
});
