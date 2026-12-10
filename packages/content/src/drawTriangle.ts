// Draws a triangle Diagram Spec as SVG (CONTEXT.md: Diagram, docs/adr/0005), in
// the style of NCERT Class 10 Mathematics Chapter 6: the triangle drawn to
// scale on its base BC, its vertices named outside it, each side's label beside
// it, an arc at each labelled angle and a square at a right angle, and a line DE
// parallel to BC with the parallel marks. Every word is written here from the
// Diagram Spec's numbers, checked names and labels, so the markup is safe to
// put into the page; lines and text use currentColor.

import { measureLabel, solveTriangle, type Measure, type TriangleSpec } from "./geometry.ts";
import { FONT, Labels, at, beside, between, distance, plus, round, towards, type Point } from "./svgParts.ts";

const WIDTH = 420;
const SIDE = 60; // room on either side for the side labels
const TOP = 30; // room above the top vertex for its name
const MAX_HEIGHT = 220;
const ARC = 22;
const RIGHT_ANGLE = 10;

/** The SVG markup for a triangle Diagram. */
export function drawTriangle(spec: TriangleSpec): string {
  const solved = solveTriangle(spec);
  if (typeof solved === "string") throw new Error(solved);
  const [c, a, b] = solved.sides; // AB, BC, CA
  // B at the origin, C along the base, A above it (y up).
  const ax = (a * a + c * c - b * b) / (2 * a);
  const ay = Math.sqrt(Math.max(c * c - ax * ax, 0));
  const minX = Math.min(0, ax);
  const spanX = Math.max(a, ax) - minX;
  const scale = Math.min((WIDTH - 2 * SIDE) / spanX, MAX_HEIGHT / Math.max(ay, 1e-9));
  const left = (WIDTH - spanX * scale) / 2;
  const toSvg = (x: number, y: number): Point => ({ x: left + (x - minX) * scale, y: TOP + (ay - y) * scale });
  const corner = [toSvg(ax, ay), toSvg(0, 0), toSvg(a, 0)] as const;
  const centre = { x: (corner[0].x + corner[1].x + corner[2].x) / 3, y: (corner[0].y + corner[1].y + corner[2].y) / 3 };

  const parts: string[] = [`<path data-part="triangle" d="M${at(corner[0])}L${at(corner[1])}L${at(corner[2])}Z"/>`];
  const labels = new Labels(WIDTH);
  spec.vertices.forEach((name, k) => {
    const out = plus(corner[k]!, towards(centre, corner[k]!), 14);
    labels.add(out.x, out.y + FONT / 3, name);
  });

  // The parallel line DE, with D on AB and E on CA.
  const p = spec.parallel;
  const d = between(corner[0], corner[1], solved.ratio);
  const e = between(corner[0], corner[2], solved.ratio);
  if (p) {
    parts.push(`<path data-part="parallel" d="M${at(d)}L${at(e)}"/>`);
    // The parallel marks: an arrowhead stroke at the middle of DE and of BC, pointing the same way.
    for (const [from, to] of [[d, e], [corner[1], corner[2]]] as const) {
      const along = towards(from, to);
      const normal = { x: -along.y, y: along.x };
      const middle = between(from, to);
      const tip = plus(middle, along, 4);
      parts.push(`<path data-part="parallel-mark" d="M${at(plus(plus(middle, along, -3), normal, 4))}L${at(tip)}L${at(plus(plus(middle, along, -3), normal, -4))}" stroke-width="1.5"/>`);
    }
    labels.add(...xy(plus(d, towards(corner[2], d), 14)), p.d);
    labels.add(...xy(plus(e, towards(corner[1], e), 14)), p.e);
  }

  // The parallel line's parts, beside their stretch of each side, then each side's own label, a step further out if it has parts.
  const partLabel = (m: Measure) => measureLabel(m, spec.unit);
  const parted = { 0: p && (partLabel(p.ad) || partLabel(p.db)), 2: p && (partLabel(p.ae) || partLabel(p.ec)) } as Record<number, string | null | undefined>;
  if (p) {
    for (const [from, to, m] of [[corner[0], d, p.ad], [d, corner[1], p.db], [corner[0], e, p.ae], [e, corner[2], p.ec]] as const) {
      const text = partLabel(m);
      labels.add(...xy(beside(from, to, centre, text)), text);
    }
    const text = partLabel(p.de);
    // DE's label inside the trapezium, below the line.
    labels.add(...xy(beside(d, e, corner[0], text, 6)), text);
  }
  spec.sides.forEach((side, i) => {
    const text = measureLabel(side, spec.unit);
    const [from, to] = [corner[i]!, corner[(i + 1) % 3]!];
    labels.add(...xy(beside(from, to, centre, text, parted[i] ? 26 : 8)), text);
  });

  // Each angle: a square for a right angle, else an arc with its label inside the triangle.
  spec.angles.forEach((angle, k) => {
    const vertex = corner[k]!;
    const toNext = towards(vertex, corner[(k + 1) % 3]!);
    const toPrevious = towards(vertex, corner[(k + 2) % 3]!);
    const degrees = solved.angles[k]!;
    const shortest = Math.min(distance(vertex, corner[(k + 1) % 3]!), distance(vertex, corner[(k + 2) % 3]!));
    // A right angle the Diagram Spec gives, not one the drawing's picked shape happens to make.
    if (isRight(angle)) {
      const size = Math.min(RIGHT_ANGLE, shortest / 4);
      const one = plus(vertex, toNext, size);
      const both = plus(one, toPrevious, size);
      parts.push(`<path data-part="right-angle" d="M${at(one)}L${at(both)}L${at(plus(vertex, toPrevious, size))}" stroke-width="1.5"/>`);
      return;
    }
    const text = measureLabel(angle, "°");
    if (text === "") return;
    const radius = Math.min(ARC, shortest / 3);
    const from = plus(vertex, toNext, radius);
    const to = plus(vertex, toPrevious, radius);
    const sweep = toNext.x * toPrevious.y - toNext.y * toPrevious.x > 0 ? 1 : 0;
    parts.push(`<path data-part="angle" d="M${at(from)}A${round(radius)} ${round(radius)} 0 0 ${sweep} ${at(to)}" stroke-width="1.5"/>`);
    // Along the angle's bisector, far enough out that the label clears both sides; a narrow angle's label
    // has no room inside, so it goes outside, beyond the vertex's name.
    const bisector = towards({ x: 0, y: 0 }, plus(toNext, toPrevious));
    const half = (degrees * Math.PI) / 360;
    const reach = Math.max(radius + 12, (text.length * 3.6 + 4) / Math.sin(half));
    if (reach <= 70) labels.add(...xy(plus(vertex, bisector, reach), FONT / 3), text);
    else {
      const out = towards(centre, vertex);
      const room = 14 + Math.abs(out.y) * (FONT + 5) + Math.abs(out.x) * ((text.length + 2) * 3.6 + 8);
      labels.add(...xy(plus(vertex, out, room), FONT / 3), text);
    }
  });

  const top = Math.min(labels.top(), TOP) - 6;
  const bottom = Math.max(labels.bottom(), corner[1].y + 10) + 6;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${round(top)} ${WIDTH} ${round(bottom - top)}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" font-size="${FONT}">`,
    ...parts,
    `<g fill="currentColor" stroke="none">${labels.markup()}</g>`,
    "</svg>",
  ].join("");
}

/** A right angle the Diagram Spec gives, drawn with its square rather than a label. */
const isRight = (angle: Measure) => angle.value !== null && Math.abs(angle.value - 90) < 0.5 && angle.show !== "?";

/** A point's coordinates for Labels.add, lowered by `drop` to sit the text's middle on it. */
function xy(p: Point, drop = 0): [number, number] {
  return [p.x, p.y + drop];
}

/** "AB = 6 cm", "CA unknown", or nothing for a measure the drawing doesn't label. */
function said(name: string, measure: Measure, unit: string): string | null {
  const label = measureLabel(measure, unit);
  if (label === "") return null;
  return label === "?" ? `${name} unknown` : `${name} = ${label}`;
}

/** "a", "a and b", "a, b and c" */
function list(items: string[]): string {
  return items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

/** What the drawing shows, in words, for screen readers: only the labels it shows. */
export function describeTriangle(spec: TriangleSpec): string {
  const [A, B, C] = spec.vertices;
  const sideNames = [`${A}${B}`, `${B}${C}`, `${C}${A}`];
  const right = spec.angles.findIndex(isRight);
  const items = [
    ...spec.sides.map((side, i) => said(sideNames[i]!, side, spec.unit)),
    ...spec.angles.map((angle, k) => (k === right ? null : said(`angle ${spec.vertices[k]}`, angle, "°"))),
  ].filter((item): item is string => item !== null);
  const withItems = items.length > 0 ? ` with ${list(items)}` : "";
  const rightAngle = right === -1 ? "" : `${items.length > 0 ? ", and" : " with"} a right angle at ${spec.vertices[right]}`;
  const sentences = [`Triangle ${A}${B}${C}${withItems}${rightAngle}.`];
  const p = spec.parallel;
  if (p) {
    const parts = [
      said(`${A}${p.d}`, p.ad, spec.unit),
      said(`${p.d}${B}`, p.db, spec.unit),
      said(`${A}${p.e}`, p.ae, spec.unit),
      said(`${p.e}${C}`, p.ec, spec.unit),
      said(`${p.d}${p.e}`, p.de, spec.unit),
    ].filter((item): item is string => item !== null);
    sentences.push(`${p.d}${p.e} is parallel to ${B}${C}, with ${p.d} on ${A}${B} and ${p.e} on ${A}${C}${parts.length > 0 ? `: ${list(parts)}` : ""}.`);
  }
  return sentences.join(" ");
}
