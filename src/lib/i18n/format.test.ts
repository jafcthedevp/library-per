import { describe, expect, it } from "vitest";

import { countText, fillText } from "@/lib/i18n/format";

describe("fillText", () => {
  it("rellena los huecos, también repetidos", () => {
    expect(fillText("{a} y {b}, {a}", { a: "uno", b: 2 })).toBe("uno y 2, uno");
  });

  it("no interpreta los símbolos especiales de un título", () => {
    expect(fillText("Mostrar {title}", { title: "$& {a}" })).toBe(
      "Mostrar $& {a}",
    );
  });

  it("falla si falta un valor", () => {
    expect(() => fillText("{count} min", {})).toThrow(RangeError);
  });
});

describe("countText", () => {
  const texts = { one: "{count} capítulo", other: "{count} capítulos" };

  it.each([
    [0, "0 capítulos"],
    [1, "1 capítulo"],
    [5, "5 capítulos"],
  ])("%i", (count, expected) => {
    expect(countText("es", texts, count)).toBe(expected);
  });
});
