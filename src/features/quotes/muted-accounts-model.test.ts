import { describe, expect, it } from "vitest";

import {
  neighborAfterRemoval,
  unmutedNotice,
} from "@/features/quotes/muted-accounts-model";

describe("neighborAfterRemoval", () => {
  it("va a la persona siguiente", () => {
    expect(neighborAfterRemoval(["a", "b", "c"], "b")).toBe("c");
  });

  it("si era la última, va a la anterior", () => {
    expect(neighborAfterRemoval(["a", "b", "c"], "c")).toBe("b");
  });

  it("si no queda nadie, null", () => {
    expect(neighborAfterRemoval(["a"], "a")).toBeNull();
  });

  it("si no estaba en la lista, null", () => {
    expect(neighborAfterRemoval(["a", "b"], "z")).toBeNull();
  });
});

describe("unmutedNotice", () => {
  it("nombra a la persona", () => {
    expect(unmutedNotice("Ana")).toBe("Volverás a ver los Quotes de Ana.");
  });
});
