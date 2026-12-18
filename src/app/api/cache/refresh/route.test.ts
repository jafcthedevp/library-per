// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const { revalidateTag } = vi.hoisted(() => ({ revalidateTag: vi.fn() }));
vi.mock("next/cache", () => ({ revalidateTag }));

import { POST } from "@/app/api/cache/refresh/route";

const SECRET = "x".repeat(40);

function request(authorization?: string): Request {
  return new Request("http://localhost:3000/api/cache/refresh", {
    method: "POST",
    headers: authorization ? { authorization } : {},
  });
}

describe("POST /api/cache/refresh", () => {
  beforeEach(() => {
    revalidateTag.mockClear();
    vi.unstubAllEnvs();
  });

  it("sin secreto configurado responde 404 y no refresca", async () => {
    vi.stubEnv("CACHE_REFRESH_SECRET", "");
    const response = await POST(request(`Bearer ${SECRET}`));
    expect(response.status).toBe(404);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("con un secreto incorrecto o ausente responde 401 y no refresca", async () => {
    vi.stubEnv("CACHE_REFRESH_SECRET", SECRET);
    expect((await POST(request())).status).toBe(401);
    expect((await POST(request("Bearer otro-secreto"))).status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("con el secreto correcto refresca solo el catálogo, sin servir la copia vieja", async () => {
    vi.stubEnv("CACHE_REFRESH_SECRET", SECRET);
    const response = await POST(request(`Bearer ${SECRET}`));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ refreshed: ["catalog"] });
    expect(revalidateTag).toHaveBeenCalledOnce();
    expect(revalidateTag).toHaveBeenCalledWith("catalog", { expire: 0 });
  });
});
