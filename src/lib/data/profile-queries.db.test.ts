/**
 * Perfiles y `follows` contra la base REAL, como anónimo (`pnpm test:db`). Los perfiles,
 * sus conteos y las listas son públicos: se comprueba que cada consulta devuelve lo mismo
 * que un conteo directo. Las escrituras deben llegar a la base y ser rechazadas (42501).
 * Con sesión (seguir, cambiar el `@usuario`, la biografía) lo prueba
 * `supabase/tests/0006_perfiles.sql`.
 */
import { describe, expect, it } from "vitest";

import {
  queryFollowPage,
  queryIsFollowing,
  queryOwnProfileSettings,
  queryPublicProfile,
} from "@/lib/data/profile-queries";
import {
  changeOwnUsername,
  followProfile,
  unfollowProfile,
  updateOwnBio,
} from "@/lib/data/profile-writes";
import { createAnonClient, readSupabasePublicEnv } from "@/lib/data/supabase";
import { FOLLOW_PAGE_SIZE } from "@/lib/domain/profiles";

const client = createAnonClient(readSupabasePublicEnv(process.env));

const MISSING = "00000000-0000-4000-8000-000000000006";
const PERMISSION_DENIED = "42501";

/** Un perfil real con `@usuario` (al menos el del autor existe). */
async function someProfile(): Promise<{ id: string; username: string }> {
  const { data, error } = await client
    .from("profiles")
    .select("id, username")
    .not("username", "is", null)
    .order("created_at")
    .limit(1)
    .single();
  if (error) throw new Error(`someProfile: ${error.message}`);
  if (data.username === null) throw new Error("someProfile: sin @usuario");
  return { id: data.id, username: data.username };
}

async function countFollows(
  column: "followee_id" | "follower_id",
  profileId: string,
): Promise<number> {
  const { count, error } = await client
    .from("follows")
    .select("followee_id", { count: "exact" })
    .eq(column, profileId)
    .limit(0);
  if (error) throw new Error(`countFollows: ${error.message}`);
  if (count === null) throw new Error("countFollows: sin conteo");
  return count;
}

describe("perfil público como anónimo", () => {
  it("un @usuario que no existe no tiene perfil", async () => {
    await expect(
      queryPublicProfile(client, "nadie_se_llama_asi_0006"),
    ).resolves.toBeNull();
  });

  it("devuelve el perfil con los mismos conteos que la tabla", async () => {
    const { id, username } = await someProfile();
    const profile = await queryPublicProfile(client, username);
    expect(profile).toMatchObject({ id, username });
    expect(profile?.followerCount).toBe(await countFollows("followee_id", id));
    expect(profile?.followingCount).toBe(await countFollows("follower_id", id));
  });
});

describe("seguidores y seguidos como anónimo", () => {
  it("cada lista trae como mucho una página, de lo más reciente a lo más antiguo", async () => {
    const { id } = await someProfile();
    for (const [kind, column] of [
      ["followers", "followee_id"],
      ["following", "follower_id"],
    ] as const) {
      const page = await queryFollowPage(client, id, kind, null);
      const total = await countFollows(column, id);
      expect(page.items).toHaveLength(Math.min(total, FOLLOW_PAGE_SIZE));
      expect(page.next === null).toBe(total <= FOLLOW_PAGE_SIZE);
      const dates = page.items.map((entry) => Date.parse(entry.followedAt));
      expect(dates).toEqual([...dates].sort((a, b) => b - a));
    }
  });

  it("acepta el filtro del cursor (keyset)", async () => {
    const { id } = await someProfile();
    const page = await queryFollowPage(client, id, "followers", {
      followedAt: "2000-01-01T00:00:00.000001+00:00",
      personId: MISSING,
    });
    expect(page).toEqual({ items: [], next: null });
  });

  it("nadie sigue a un perfil que no existe", async () => {
    await expect(queryIsFollowing(client, MISSING, MISSING)).resolves.toBe(
      false,
    );
  });

  it("lee el @usuario de un perfil para editarlo (los perfiles son públicos)", async () => {
    const { id, username } = await someProfile();
    await expect(queryOwnProfileSettings(client, id)).resolves.toMatchObject({
      username,
    });
  });
});

describe("escrituras como anónimo", () => {
  it("no puede seguir ni dejar de seguir", async () => {
    const follow = await followProfile(client, MISSING);
    expect(follow.ok).toBe(false);
    if (!follow.ok) expect(follow.error.code).toBe(PERMISSION_DENIED);

    const unfollow = await unfollowProfile(client, MISSING, MISSING);
    expect(unfollow.ok).toBe(false);
    if (!unfollow.ok) expect(unfollow.error.code).toBe(PERMISSION_DENIED);
  });

  it("no puede cambiar la biografía ni el @usuario", async () => {
    const bio = await updateOwnBio(client, MISSING, "Hola");
    expect(bio.ok).toBe(false);
    if (!bio.ok) expect(bio.error.code).toBe(PERMISSION_DENIED);

    const username = await changeOwnUsername(client, MISSING, "otro_nombre");
    expect(username.ok).toBe(false);
    if (!username.ok) expect(username.error.code).toBe(PERMISSION_DENIED);
  });
});
