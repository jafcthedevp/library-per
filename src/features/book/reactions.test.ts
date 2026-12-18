import { describe, expect, it } from "vitest";
import { reactionLabel } from "@/features/book/reactions";

describe("reactionLabel", () => {
  it("sin reacciones muestra solo el nombre", () => {
    expect(reactionLabel("Me encantó", 0)).toBe("Me encantó");
  });

  it("con reacciones muestra el total guardado", () => {
    expect(reactionLabel("Me encantó", 1)).toBe("Me encantó · 1");
    expect(reactionLabel("Me hizo reír", 4)).toBe("Me hizo reír · 4");
  });
});
