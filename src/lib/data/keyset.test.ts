import { describe, expect, it } from "vitest";

import { keysetAfter } from "@/lib/data/keyset";

describe("keysetAfter", () => {
  it("lo anterior en fecha, o la misma fecha con un id menor", () => {
    expect(
      keysetAfter(
        "2026-12-20T10:00:00.5+00:00",
        "follower_id",
        "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c03",
      ),
    ).toBe(
      'created_at.lt."2026-12-20T10:00:00.5+00:00",and(created_at.eq."2026-12-20T10:00:00.5+00:00",follower_id.lt.9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c03)',
    );
  });
});
