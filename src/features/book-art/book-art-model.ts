import type { BookCategory, HexColor } from "@/lib/domain/types";

/**
 * La ilustración de un libro sin imagen propia (spec 0010): una escena por categoría,
 * dibujada solo con sus datos. El mismo libro da siempre el mismo dibujo, también entre
 * servidor y navegador.
 */

export interface BookArtSource {
  category: BookCategory;
  coverColor: HexColor;
  number: number;
}

/** Lado del lienzo cuadrado; quien lo muestra recorta lo que sobra. */
export const ART_SIZE = 800;

/** Movimientos lentos de la escena; cada uno es un `@keyframes art-*` de globals.css. */
export type ArtMotion = "rise" | "drift" | "sway" | "flicker" | "cloud";

export type ArtNode =
  | {
      kind: "path";
      d: string;
      fill?: string;
      stroke?: string;
      strokeWidth?: number;
      opacity?: number;
      transform?: string;
    }
  | {
      kind: "circle";
      cx: number;
      cy: number;
      r: number;
      fill: string;
      opacity?: number;
    }
  | { kind: "group"; transform?: string; children: readonly ArtNode[] }
  /** Solo se ve lo que queda dentro del trazo. */
  | { kind: "clip"; d: string; children: readonly ArtNode[] }
  | {
      kind: "motion";
      motion: ArtMotion;
      seconds: number;
      children: readonly ArtNode[];
    };

export interface BookArtScene {
  /** Degradado de fondo, de arriba abajo. */
  sky: { top: string; bottom: string };
  nodes: readonly ArtNode[];
}

const NIGHT: HexColor = "#050507";
const WARM: HexColor = "#ffe2b0";
const CLAY: HexColor = "#e8b98a";
const LIGHT: HexColor = "#fff0cf";
const LAMP: HexColor = "#ffe0a3";

function channels(color: HexColor): readonly number[] {
  if (!/^#[0-9a-f]{6}$/iu.test(color)) {
    throw new RangeError(`Color de portada inválido: ${color}`);
  }
  return [1, 3, 5].map((at) => Number.parseInt(color.slice(at, at + 2), 16));
}

/** Mezcla dos colores: 0 deja el primero y 1, el segundo. */
export function mixColors(from: HexColor, to: HexColor, amount: number) {
  const target = channels(to);
  const mixed = channels(from).map((value, index) =>
    Math.round(value + ((target[index] ?? value) - value) * amount),
  );
  return `rgb(${mixed.join(" ")})`;
}

/** Números "al azar" que siempre salen iguales para el mismo libro. */
function seededRange(seed: number): (min: number, max: number) => number {
  const MODULUS = 2147483647;
  let state = seed % MODULUS || 1;
  return (min, max) => {
    state = (state * 16807) % MODULUS;
    return min + (max - min) * (state / MODULUS);
  };
}

interface Brush {
  /** Hacia la noche. */
  dark: (amount: number) => string;
  /** Hacia la luz cálida. */
  warm: (amount: number) => string;
  mix: (to: HexColor, amount: number) => string;
  range: (min: number, max: number) => number;
  number: number;
}

const path = (
  fill: string,
  d: string,
  rest: { opacity?: number; transform?: string } = {},
): ArtNode => ({ kind: "path", fill, d, ...rest });

const circle = (
  fill: string,
  cx: number,
  cy: number,
  r: number,
  opacity?: number,
): ArtNode => ({ kind: "circle", fill, cx, cy, r, opacity });

const moving = (
  motion: ArtMotion,
  seconds: number,
  children: readonly ArtNode[],
): ArtNode => ({ kind: "motion", motion, seconds, children });

const round = (value: number) => Math.round(value * 10) / 10;

function hill(
  { range }: Brush,
  fill: string,
  y: number,
  height: number,
): ArtNode {
  const shift = range(-60, 60);
  return path(
    fill,
    `M-20 ${round(y + height * 0.4)}C140 ${round(y - height + shift)} 300 ${y + height} 460 ${y}S720 ${round(y - height - shift * 0.4)} 820 ${round(y + height * 0.2)}V820H-20Z`,
  );
}

function stars({ range, warm }: Brush, count: number): ArtNode[] {
  return Array.from({ length: count }, () =>
    circle(
      warm(0.8),
      Math.round(range(0, ART_SIZE)),
      Math.round(range(0, 430)),
      round(range(1, 2.8)),
    ),
  );
}

/** Poesía: la luna sobre la cordillera y una bandada que cruza. */
function poetry(brush: Brush): BookArtScene {
  const { dark, warm, mix, range } = brush;
  const peaks = (y: number, height: number, fill: string, count: number) => {
    const points = Array.from({ length: count }, (_, index) => {
      const x = (step: number) => Math.round(-20 + (840 * step) / count);
      return `L${x(index + 0.5)} ${Math.round(y - range(0.35, 1) * height)}L${x(index + 1)} ${Math.round(y - range(0, 0.25) * height)}`;
    });
    return path(fill, `M-20 820V${y}${points.join("")}V820Z`);
  };
  const birds = Array.from({ length: 9 }, (_, index) => {
    const column = index % 5;
    const x = Math.round(280 + column * 62 + range(-14, 14));
    const y = Math.round(
      300 + Math.abs(column - 2) * 26 + (index > 4 ? 74 : 0) + range(-10, 10),
    );
    return path(
      dark(0.97),
      "M0 0C-7-13-22-17-34-10-22-9-12-2-5 9L0 14 5 9C12-2 22-9 34-10 22-17 7-13 0 0Z",
      { transform: `translate(${x} ${y}) scale(${round(range(0.8, 1.5))})` },
    );
  });
  return {
    sky: { top: dark(0.72), bottom: warm(0.12) },
    nodes: [
      ...stars(brush, 70),
      moving("rise", 16, [
        circle(warm(0.78), 410, 300, 150),
        circle(warm(0.62), 365, 262, 26),
        circle(warm(0.65), 450, 335, 38),
        circle(warm(0.62), 430, 235, 13),
      ]),
      peaks(560, 190, mix("#ffffff", 0.1), 4),
      peaks(640, 190, dark(0.35), 5),
      peaks(720, 150, dark(0.68), 4),
      moving("drift", 18, birds),
    ],
  };
}

/** Crónica: un vano trapezoidal en un muro inca que da al valle. */
function chronicle({ dark, warm, mix, range }: Brush): BookArtScene {
  const stones: ArtNode[] = [];
  for (let row = 0; row < 9; row++) {
    const y = row * 92 - 8;
    let x = -60 + range(-30, 0);
    while (x < 840) {
      const width = range(90, 170);
      const at = (px: number, py: number) =>
        `${round(px + range(-9, 9))} ${round(py + range(-9, 9))}`;
      stones.push({
        kind: "path",
        stroke: dark(0.72),
        strokeWidth: 9,
        fill: range(0, 1) < 0.3 ? mix(CLAY, 0.12) : dark(range(0.05, 0.34)),
        d: `M${at(x, y)}L${at(x + width * 0.5, y)}L${at(x + width, y)}L${at(x + width, y + 92)}L${at(x + width * 0.4, y + 92)}L${at(x, y + 92)}Z`,
      });
      x += width;
    }
  }
  return {
    sky: { top: dark(0.7), bottom: dark(0.7) },
    nodes: [
      ...stones,
      {
        kind: "path",
        fill: dark(0.1),
        stroke: dark(0.78),
        strokeWidth: 8,
        d: "M232 142H568V206H232Z",
      },
      path(dark(0.55), "M280 206H520L576 700H224Z"),
      {
        kind: "clip",
        d: "M300 214H500L548 700H252Z",
        children: [
          path(warm(0.62), "M240 200H560V710H240Z"),
          moving("rise", 15, [
            circle(LIGHT, 400, 420, 82),
            circle(LIGHT, 400, 420, 124, 0.28),
          ]),
          path(
            mix("#c98a55", 0.5),
            "M230 600L330 500 400 560 480 470 580 600V720H230Z",
          ),
          path(dark(0.25), "M230 650L300 585 420 640 520 570 580 640V720H230Z"),
        ],
      },
      path(dark(0.62), "M-10 700H810V810H-10Z"),
      path(warm(0.55), "M252 700H548L690 810H110Z", { opacity: 0.62 }),
    ],
  };
}

function clouds({ warm }: Brush): ArtNode {
  return moving("cloud", 22, [
    path(
      warm(0.5),
      "M60 250H420A16 16 0 0 0 420 218H300A26 26 0 0 0 250 200 40 40 0 0 0 176 218H60A16 16 0 0 0 60 250ZM470 330H770A12 12 0 0 0 770 306H640A24 24 0 0 0 590 306H470A12 12 0 0 0 470 330Z",
      { opacity: 0.55 },
    ),
  ]);
}

/** Narrativa, primera variante: la plaza de una ciudad virreinal al atardecer. */
function colonialSquare(brush: Brush): BookArtScene {
  const { dark, warm, range } = brush;
  const window = (x: number, y: number) =>
    moving("flicker", round(range(5, 9)), [
      path(
        warm(0.86),
        `M${round(x)} ${round(y + 34)}v-24a10 10 0 0 1 20 0v24Z`,
      ),
    ]);
  const houses: ArtNode[] = [];
  for (let x = -20; x < 820;) {
    const width = range(80, 130);
    const height = range(80, 170);
    if (x + width < 255 || x > 545) {
      const top = round(640 - height);
      const left = round(x);
      const right = round(x + width);
      houses.push(
        path(dark(range(0.5, 0.66)), `M${left} 640V${top}H${right - 5}V640Z`),
        path(
          dark(0.75),
          `M${left - 5} ${top - 9}H${right}V${top + 3}H${left - 5}Z`,
        ),
        window(x + width * 0.25, top + 34),
      );
      if (width > 100) houses.push(window(x + width * 0.6, top + 34));
    }
    x += width;
  }
  const tower = (x: number): ArtNode => ({
    kind: "group",
    transform: `translate(${x} 0)`,
    children: [
      path(dark(0.62), "M0 640V330H86V640Z"),
      path(dark(0.45), "M60 640V330H86V640Z"),
      path(
        dark(0.74),
        "M-8 330H94V316H-8ZM-8 440H94V430H-8ZM4 316C8 262 78 262 82 316ZM40 268V226H32V219H40V206H46V219H54V226H46V268Z",
      ),
      path(warm(0.7), "M27 416V366A16 16 0 0 1 59 366V416Z"),
      circle(dark(0.8), 43, 386, 13),
    ],
  });
  return {
    sky: { top: dark(0.3), bottom: warm(0.55) },
    nodes: [
      moving("rise", 16, [circle(warm(0.82), 430, 350, 118)]),
      clouds(brush),
      hill(brush, warm(0.22), 520, 60),
      ...houses,
      tower(262),
      tower(452),
      path(dark(0.55), "M348 640V430C368 392 432 392 452 430V640Z"),
      circle(warm(0.78), 400, 462, 24),
      path(warm(0.72), "M372 640V562A28 28 0 0 1 428 562V640Z"),
      path(dark(0.8), "M-10 636H810V810H-10Z"),
      path(warm(0.6), "M372 640H428L520 800H280Z", { opacity: 0.4 }),
    ],
  };
}

/** Narrativa, segunda variante: palmeras en el desierto de la costa. */
function coastalDesert(brush: Brush): BookArtScene {
  const { dark, warm } = brush;
  const palm = (x: number, y: number, scale: number): ArtNode => ({
    kind: "group",
    transform: `translate(${x} ${y}) scale(${scale})`,
    children: [
      path(dark(0.82), "M-7 0C-2-80 0-150 14-214L24-212C12-150 10-80 9 0Z"),
      moving("sway", 7, [
        path(
          dark(0.82),
          "M18-214C-14-262-70-262-104-222-66-236-30-232 18-206 50-262 110-268 146-226 104-240 66-230 18-206-24-216-70-196-84-148-54-184-22-198 18-206 56-212 104-196 122-146 92-180 58-196 18-206 8-250 20-290 54-306 40-270 34-240 18-206Z",
        ),
      ]),
    ],
  });
  return {
    sky: { top: dark(0.12), bottom: warm(0.62) },
    nodes: [
      moving("rise", 16, [circle(warm(0.82), 400, 350, 165)]),
      clouds(brush),
      hill(brush, warm(0.36), 540, 70),
      hill(brush, warm(0.12), 600, 60),
      palm(300, 650, 1.05),
      palm(372, 664, 1.45),
      palm(500, 650, 1.15),
      palm(620, 640, 0.8),
      palm(150, 640, 0.75),
      hill(brush, dark(0.38), 670, 50),
      hill(brush, dark(0.72), 745, 40),
    ],
  };
}

/** Historias: una casa con la luz encendida, de noche, junto a un árbol. */
function litHouse(brush: Brush): BookArtScene {
  const { dark, warm } = brush;
  return {
    sky: { top: dark(0.72), bottom: warm(0.2) },
    nodes: [
      ...stars(brush, 60),
      moving("rise", 18, [circle(warm(0.85), 560, 210, 52)]),
      hill(brush, dark(0.25), 560, 80),
      path(
        dark(0.6),
        "M-20 700C160 560 300 590 420 590S700 600 820 690V820H-20Z",
      ),
      path(dark(0.82), "M318 600V486H500V600ZM452 420V384H474V440Z"),
      path(dark(0.5), "M296 492L409 398 522 492Z"),
      moving("flicker", 7, [
        path(LAMP, "M346 516H396V562H346Z"),
        path(LAMP, "M346 562H396L470 760H270Z", { opacity: 0.25 }),
      ]),
      path(dark(0.82), "M368 516H374V562H368ZM346 536H396V542H346Z"),
      path(dark(0.65), "M430 600V528H470V600Z"),
      path(dark(0.86), "M228 640L238 470 252 470 262 640Z"),
      moving("sway", 8, [
        path(
          dark(0.7),
          "M245 500C170 510 140 440 184 404 172 340 238 306 274 344 330 340 344 410 312 438 322 484 286 508 245 500Z",
        ),
        path(
          dark(0.5),
          "M206 408C206 366 240 350 266 366 238 372 222 388 206 408Z",
        ),
      ]),
      path(dark(0.84), "M-20 760C180 670 420 700 820 770V820H-20Z"),
    ],
  };
}

/** Romance: una barca con dos personas frente al sol que se pone en el mar. */
function boatAtSunset(brush: Brush): BookArtScene {
  const { dark, warm, range } = brush;
  const glints = Array.from({ length: 11 }, (_, index) => {
    const width = 210 - index * 13 + range(-24, 24);
    const x = 400 - width / 2 + range(-16, 16);
    return path(
      warm(0.8),
      `M${round(x)} ${512 + index * 25}h${round(width)}v5h-${round(width)}Z`,
      { opacity: round(0.8 - index * 0.055) },
    );
  });
  return {
    sky: { top: dark(0.45), bottom: warm(0.6) },
    nodes: [
      moving("rise", 20, [
        circle(warm(0.85), 400, 440, 190, 0.25),
        circle(warm(0.85), 400, 440, 138),
      ]),
      clouds(brush),
      path(dark(0.42), "M-10 500H810V810H-10Z"),
      moving("flicker", 8, glints),
      path(
        dark(0.6),
        "M-10 505V396C60 380 96 424 150 440S214 490 250 505ZM810 505V430C748 420 716 462 664 474S610 496 580 505Z",
      ),
      moving("sway", 9, [
        path(
          dark(0.88),
          "M282 578H518C500 622 462 634 400 634S300 622 282 578Z",
        ),
        path(
          dark(0.88),
          "M348 580C346 540 354 524 368 522S392 540 390 580ZM404 580C402 536 412 518 428 516S454 536 452 580Z",
        ),
        circle(dark(0.88), 371, 504, 17),
        circle(dark(0.88), 425, 498, 18),
      ]),
      path(
        dark(0.7),
        "M-10 720C120 700 220 736 400 720S680 704 810 724V810H-10Z",
      ),
    ],
  };
}

/** Anécdotas: una taza que humea en la mesa, junto a la ventana. */
function steamingCup(brush: Brush): BookArtScene {
  const { dark, warm } = brush;
  return {
    sky: { top: dark(0.5), bottom: dark(0.3) },
    nodes: [
      path(dark(0.72), "M196 60H604V560H196Z"),
      {
        kind: "clip",
        d: "M214 78H586V542H214Z",
        children: [
          path(warm(0.5), "M200 60H600V560H200Z"),
          moving("rise", 17, [circle(warm(0.85), 470, 220, 70)]),
          hill(brush, warm(0.25), 420, 60),
          hill(brush, dark(0.3), 490, 50),
        ],
      },
      path(dark(0.72), "M392 78H408V542H392ZM214 290H586V304H214Z"),
      path(dark(0.8), "M-10 640H810V810H-10Z"),
      path(warm(0.4), "M-10 640H810V652H-10Z", { opacity: 0.5 }),
      moving("sway", 6, [
        path(
          warm(0.9),
          "M368 440C340 404 392 380 366 338 412 376 366 404 388 440ZM422 444C394 400 452 376 424 320 474 372 420 402 442 444Z",
          { opacity: 0.6 },
        ),
      ]),
      path(warm(0.75), "M312 470H488C488 560 462 622 400 622S312 560 312 470Z"),
      path(
        warm(0.55),
        "M452 470H488C488 560 462 622 400 622 440 600 452 540 452 470Z",
      ),
      {
        kind: "path",
        fill: "none",
        stroke: warm(0.6),
        strokeWidth: 15,
        d: "M484 496C540 484 540 572 468 570",
      },
      path(warm(0.6), "M284 622H516C504 644 470 650 400 650S296 644 284 622Z"),
      path(dark(0.75), "M324 470H476C470 486 440 490 400 490S330 486 324 470Z"),
    ],
  };
}

const scenes: Record<BookCategory, (brush: Brush) => BookArtScene> = {
  Romance: boatAtSunset,
  Anécdotas: steamingCup,
  Historias: litHouse,
  Narrativa: (brush) =>
    brush.number % 4 < 2 ? colonialSquare(brush) : coastalDesert(brush),
  Poesía: poetry,
  Crónica: chronicle,
};

export function composeBookArt({
  category,
  coverColor,
  number,
}: BookArtSource): BookArtScene {
  return scenes[category]({
    dark: (amount) => mixColors(coverColor, NIGHT, amount),
    warm: (amount) => mixColors(coverColor, WARM, amount),
    mix: (to, amount) => mixColors(coverColor, to, amount),
    range: seededRange(number * 7919 + category.length * 104729),
    number,
  });
}
