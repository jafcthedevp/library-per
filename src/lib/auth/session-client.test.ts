import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createSessionClient } from "@/lib/auth/session-client";

const { io, getAll } = vi.hoisted(() => ({
  io: vi.fn<() => Promise<void>>(),
  getAll: vi.fn<() => { name: string; value: string }[]>(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ io }));
vi.mock("next/headers", () => ({ cookies: async () => ({ getAll }) }));

const NOW = new Date("2026-12-21T12:00:00Z");

/** Cookie de una sesión vigente, como la guarda `@supabase/ssr`. */
function sessionCookie(): { name: string; value: string } {
  const session = {
    access_token: "token",
    refresh_token: "refresco",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: NOW.getTime() / 1000 + 3600,
    user: { id: "00000000-0000-4000-8000-000000000000" },
  };
  const encoded = Buffer.from(JSON.stringify(session)).toString("base64url");
  return { name: "sb-ejemplo-auth-token", value: `base64-${encoded}` };
}

describe("createSessionClient", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://ejemplo.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_prueba");
    vi.useFakeTimers({ now: NOW });
    getAll.mockReturnValue([sessionCookie()]);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("no lee la sesión ni la hora mientras Next prepara la página", async () => {
    // Al prerenderizar, `io()` no se resuelve nunca.
    io.mockReturnValue(new Promise<void>(() => {}));
    const now = vi.spyOn(Date, "now");

    void createSessionClient();
    await vi.advanceTimersByTimeAsync(10);

    expect(getAll).not.toHaveBeenCalled();
    expect(now).not.toHaveBeenCalled();
  });

  it("en una petición lee la sesión de las cookies", async () => {
    io.mockResolvedValue();

    const client = await createSessionClient();
    const { data } = await client.auth.getSession();

    expect(data.session?.access_token).toBe("token");
  });
});
