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
