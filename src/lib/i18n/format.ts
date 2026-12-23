import type { Language } from "@/lib/i18n/languages";

/** Texto con huecos: "Mostrar {title}" + { title: "Trilce" } → "Mostrar Trilce". */
export function fillText(
  template: string,
  values: Readonly<Record<string, string | number>>,
): string {
  return template.replace(/\{(\w+)\}/gu, (_match, name: string) => {
    const value = values[name];
    if (value === undefined) {
      throw new RangeError(`Falta "${name}" en el texto: ${template}`);
    }
    return String(value);
  });
}

/** Las dos formas que usan los idiomas del sitio; `{count}` es el número. */
export interface PluralText {
  one: string;
  other: string;
}

/** Elige singular o plural con la regla de cada idioma (en francés, 0 es singular). */
export function countText(
  language: Language,
  texts: PluralText,
  count: number,
): string {
  const rule = new Intl.PluralRules(language).select(count);
  return fillText(rule === "one" ? texts.one : texts.other, { count });
}
