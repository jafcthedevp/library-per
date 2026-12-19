/** Rutas del Estudio: solo el autor las ve; a los demás `proxy.ts` les responde 404. */
export function isStudioPath(pathname: string): boolean {
  return pathname === "/estudio" || pathname.startsWith("/estudio/");
}
