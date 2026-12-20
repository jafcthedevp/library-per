/**
 * Negrita y cursiva dentro del texto de un libro propio (spec 0004, parte 2): `**negrita**`,
 * `*cursiva*` y `***ambas***`. Los clásicos no pasan por aquí: usan `***` para ocultar
 * nombres y se muestran tal cual.
 *
 * Reglas: una tanda de asteriscos (de 1 a 3) abre si la sigue un carácter que no es
 * espacio y cierra si la precede uno; cierra la marca abierta más cercana. Una marca sin
 * pareja, o una tanda de más de 3, se muestra tal cual.
 */

export type InlineSegment =
  | { kind: "text"; text: string }
  | { kind: "strong" | "em"; children: InlineSegment[] };

interface Frame {
  /** Asteriscos de la marca de apertura que aún no se emparejaron. */
  open: number;
  children: InlineSegment[];
}

const MAX_RUN = 3;
const SPACE = /\s/u;

function appendText(target: InlineSegment[], text: string): void {
  if (text === "") return;
  const last = target.at(-1);
  if (last?.kind === "text") {
    target[target.length - 1] = { kind: "text", text: last.text + text };
    return;
  }
  target.push({ kind: "text", text });
}

function appendSegments(
  target: InlineSegment[],
  segments: readonly InlineSegment[],
): void {
  for (const segment of segments) {
    if (segment.kind === "text") appendText(target, segment.text);
    else target.push(segment);
  }
}

function isSpaceOrEdge(char: string | undefined): boolean {
  return char === undefined || SPACE.test(char);
}

/** Separa el texto en segmentos con negrita y cursiva. */
export function parseInlineMarks(text: string): InlineSegment[] {
  const root: Frame = { open: 0, children: [] };
  const stack: Frame[] = [root];
  const top = (): Frame => stack.at(-1) ?? root;

  let index = 0;
  while (index < text.length) {
    if (text[index] !== "*") {
      const next = text.indexOf("*", index);
      const end = next === -1 ? text.length : next;
      appendText(top().children, text.slice(index, end));
      index = end;
      continue;
    }

    let end = index;
    while (text[end] === "*") end += 1;
    const run = end - index;
    const canClose = !isSpaceOrEdge(text[index - 1]);
    const canOpen = !isSpaceOrEdge(text[end]);
    index = end;

    if (run > MAX_RUN || (!canOpen && !canClose)) {
      appendText(top().children, "*".repeat(run));
      continue;
    }

    let left = run;
    if (canClose) {
      while (left > 0 && stack.length > 1) {
        const frame = top();
        const used = left >= 2 && frame.open >= 2 ? 2 : 1;
        const wrapped: InlineSegment = {
          kind: used === 2 ? "strong" : "em",
          children: frame.children,
        };
        frame.open -= used;
        left -= used;
        if (frame.open > 0) {
          frame.children = [wrapped];
        } else {
          stack.pop();
          top().children.push(wrapped);
        }
      }
    }
    if (left === 0) continue;
    if (canOpen) stack.push({ open: left, children: [] });
    else appendText(top().children, "*".repeat(left));
  }

  // Lo que quedó abierto no tenía pareja: sus asteriscos se muestran tal cual.
  while (stack.length > 1) {
    const frame = stack.pop();
    if (frame === undefined) break;
    const parent = top();
    appendText(parent.children, "*".repeat(frame.open));
    appendSegments(parent.children, frame.children);
  }
  return root.children;
}
