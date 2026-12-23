// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");

/** Los tokens de un tema, leídos del CSS que se publica. */
function tokensOf(theme: "dark" | "light"): Map<string, string> {
  const block = css.split(`[data-theme="${theme}"],\n`)[1]?.split("}")[0] ?? "";
  return new Map(
    [...block.matchAll(/--([\w-]+): (#[0-9a-f]{6});/gu)].map(
      ([, name = "", value = ""]) => [name, value],
    ),
  );
}

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [low = 0, high = 0] = [luminance(a), luminance(b)].sort(
    (x, y) => x - y,
  );
  return (high + 0.05) / (low + 0.05);
}

const surfaces = ["canvas", "surface", "surface-strong"];
const pairs: [string, string, number][] = [
  ...["fg", "fg-soft", "fg-muted", "accent", "success", "warning"].flatMap(
    (text) => surfaces.map((on): [string, string, number] => [text, on, 4.5]),
  ),
  ["gold", "canvas", 4.5],
  ["canvas", "fg", 4.5],
  ["fg", "accent-wash", 4.5],
  ["accent-ink", "accent-wash", 4.5],
  ["success", "success-wash", 4.5],
  ["warning", "warning-wash", 4.5],
  // El borde de un campo o de un botón: 3:1 (WCAG 1.4.11).
  ["control", "canvas", 3],
  ["control", "surface", 3],
];

describe.each(["dark", "light"] as const)("contraste del tema %s", (theme) => {
  const tokens = tokensOf(theme);
  it.each(pairs)("%s sobre %s llega a %s:1", (text, on, minimum) => {
    const [foreground, background] = [tokens.get(text), tokens.get(on)];
    if (foreground === undefined || background === undefined) {
      throw new Error(`Falta el token ${text} o ${on}`);
    }
    expect(contrast(foreground, background)).toBeGreaterThanOrEqual(minimum);
  });
});
