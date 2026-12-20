-- 0008 · Guardar el teléfono con `upsert`
--
-- La app guarda el teléfono con `upsert` de PostgREST, que en el conflicto actualiza
-- todas las columnas enviadas (`user_id` y `phone`). Postgres pide permiso de `update`
-- sobre cada una, así que con solo `update (phone)` el `upsert` fallaba siempre. Cambiar
-- `user_id` no da nada nuevo: la política de `update` exige que siga siendo el propio.
grant update (user_id) on table public.profile_contacts to authenticated;
