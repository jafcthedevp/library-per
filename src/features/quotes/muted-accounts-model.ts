/** Lista de cuentas silenciadas en Editar perfil (spec 0007). */

/**
 * A quién va el foco al quitar a alguien de la lista: a la persona siguiente, si no a la
 * anterior; `null` si no queda nadie.
 */
export function neighborAfterRemoval(
  ids: readonly string[],
  removedId: string,
): string | null {
  const index = ids.indexOf(removedId);
  if (index === -1) return null;
  return ids[index + 1] ?? ids[index - 1] ?? null;
}
