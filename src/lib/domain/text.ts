/**
 * Caracteres como los cuenta la base (`char_length`): puntos de código. Un emoji es un
 * carácter aunque en JavaScript ocupe dos unidades. Toda regla de longitud que la base
 * repite con un `check` cuenta así.
 */
export function characterCount(text: string): number {
  return [...text].length;
}
