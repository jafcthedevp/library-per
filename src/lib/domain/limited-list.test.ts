import { describe, expect, it } from "vitest";
import { takeLimited } from "@/lib/domain/limited-list";

describe("takeLimited", () => {
  it("devuelve todo si no llega ninguna fila de más", () => {
    expect(takeLimited([1, 2, 3], 3)).toEqual({
      items: [1, 2, 3],
      hasMore: false,
    });
  });

  it("corta al límite y avisa si llegó una fila de más", () => {
    expect(takeLimited([1, 2, 3, 4], 3)).toEqual({
      items: [1, 2, 3],
      hasMore: true,
    });
  });

  it("una lista vacía no tiene más", () => {
    expect(takeLimited([], 50)).toEqual({ items: [], hasMore: false });
  });

  it("rechaza un límite que no es un entero positivo", () => {
    expect(() => takeLimited([1], 0)).toThrow(RangeError);
    expect(() => takeLimited([1], 1.5)).toThrow(RangeError);
  });
});
