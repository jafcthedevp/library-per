/** Lectura de formularios en las Server Actions: todo lo que llega se valida después. */

/** Lee un campo de texto de un formulario; un archivo o un campo ausente cuenta como vacío. */
export function formText(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}
