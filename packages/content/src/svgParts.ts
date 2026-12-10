// Pieces shared by the Diagram drawings (drawRay.ts and the geometry
// drawings): numbers written into SVG, arrowheads, and labels kept apart and
// inside the drawing. Every label is text the drawing function wrote itself.

export type Point = { x: number; y: number };

/** The font size of every label, in SVG units. */
export const FONT = 13;
/** A character's rough width at FONT, for keeping labels apart. */
export const CHAR = 7.2;

export const round = (value: number) => Math.round(value * 100) / 100;
/** "12.5 40" */
export const at = (p: Point) => `${round(p.x)} ${round(p.y)}`;
export const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y) || 1;

const HEAD = { length: 8, half: 3.5 };

/** A filled arrowhead with its tip at `tip`, pointing along `direction`. */
export function head(tip: Point, direction: Point): string {
  const length = Math.hypot(direction.x, direction.y) || 1;
  const d = { x: direction.x / length, y: direction.y / length };
  const base = { x: tip.x - d.x * HEAD.length, y: tip.y - d.y * HEAD.length };
  const left = { x: base.x - d.y * HEAD.half, y: base.y + d.x * HEAD.half };
  const right = { x: base.x + d.y * HEAD.half, y: base.y - d.x * HEAD.half };
  return `<path d="M${at(tip)}L${at(left)}L${at(right)}Z" fill="currentColor" stroke="none"/>`;
}

/** An arc of `radius` round `centre`, from angle `from` to `to` (radians, y up), and a point beyond it for a label. */
export function arc(centre: Point, from: number, to: number, radius: number): { path: string; label: Point } {
  const p = (a: number, r = radius) => ({ x: centre.x + r * Math.cos(a), y: centre.y - r * Math.sin(a) });
  const sweep = to > from ? 0 : 1;
  return { path: `<path d="M${at(p(from))}A${radius} ${radius} 0 0 ${sweep} ${at(p(to))}" stroke-width="1.5"/>`, label: p((from + to) / 2, radius + 16) };
}

/** A unit vector from `a` towards `b`. */
export const towards = (a: Point, b: Point): Point => ({ x: (b.x - a.x) / distance(a, b), y: (b.y - a.y) / distance(a, b) });

export const plus = (a: Point, b: Point, times = 1): Point => ({ x: a.x + b.x * times, y: a.y + b.y * times });
export const between = (a: Point, b: Point, t = 0.5): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** Where a label goes beside the line from `a` to `b`, on the side away from `inside`, `gap` clear of it. */
export function beside(a: Point, b: Point, inside: Point, text: string, gap = 8): Point {
  const along = towards(a, b);
  let normal = { x: -along.y, y: along.x };
  const middle = between(a, b);
  if ((inside.x - middle.x) * normal.x + (inside.y - middle.y) * normal.y > 0) normal = { x: -normal.x, y: -normal.y };
  // Far enough that the label's box clears the line, whichever way the line runs.
  const reach = gap + Math.abs(normal.x) * ((text.length * CHAR) / 2) + Math.abs(normal.y) * (FONT / 2);
  const spot = plus(middle, normal, reach);
  return { x: spot.x, y: spot.y + FONT / 3 };
}

export type Anchor = "middle" | "start" | "end";

/** Labels, kept inside the drawing's width and moved down a line when one would cover another. */
export class Labels {
  private placed: { left: number; right: number; top: number; bottom: number; x: number; y: number; text: string; anchor: Anchor }[] = [];

  constructor(private readonly width: number) {}

  add(x: number, y: number, text: string, anchor: Anchor = "middle") {
    if (text === "") return;
    const width = text.length * CHAR;
    const offset = anchor === "middle" ? width / 2 : anchor === "end" ? width : 0;
    // Inside the drawing, left and right.
    const left = Math.min(Math.max(x - offset, 2), this.width - 2 - width);
    const shiftedX = left + offset;
    for (let tries = 0; ; tries++) {
      const box = { left, right: left + width, top: y - FONT + 1, bottom: y + 4 };
      const clash = this.placed.some((p) => box.left < p.right && p.left < box.right && box.top < p.bottom && p.top < box.bottom);
      if (!clash || tries > 6) {
        this.placed.push({ ...box, x: shiftedX, y, text, anchor });
        return;
      }
      y += FONT + 2;
    }
  }

  top() {
    return Math.min(Infinity, ...this.placed.map((p) => p.top));
  }

  bottom() {
    return Math.max(0, ...this.placed.map((p) => p.bottom));
  }

  markup() {
    return this.placed.map((p) => `<text x="${round(p.x)}" y="${round(p.y)}" text-anchor="${p.anchor}">${p.text}</text>`).join("");
  }
}
