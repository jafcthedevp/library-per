import { describe, expect, it } from "vitest";
import { reactionLabel } from "@/features/book/reactions";

describe("reactionLabel", () => {
  it("sin reacciones muestra solo el nombre", () => {
    expect(reactionLabel("Me encantó", 0, false)).toBe("Me encantó");
  });

  it("suma la reacción propia al total guardado", () => {
    expect(reactionLabel("Me encantó", 0, true)).toBe("Me encantó · 1");
    expect(reactionLabel("Me hizo reír", 4, true)).toBe("Me hizo reír · 5");
    expect(reactionLabel("Me hizo reír", 4, false)).toBe("Me hizo reír · 4");
  });
});
