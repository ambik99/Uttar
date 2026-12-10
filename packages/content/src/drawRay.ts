// Draws a ray diagram's Diagram Spec as SVG (CONTEXT.md: Diagram,
// docs/adr/0005), in the style of NCERT Class 10 Science Chapter 9: the
// principal axis, one mirror or lens, the object standing on the axis to its
// left and, if the Question gives it away, two standard rays traced to the
// image. Every word in the drawing is written here from the Diagram Spec's
// numbers, so the markup is safe to put into the page. Lines and text use
// currentColor, so the drawing follows the light and dark themes.
//
// Distances along the axis are to scale. Heights have their own scale (the
// object is drawn a fixed size), which keeps straight lines straight, so the
// rays still meet exactly at the image.

import { elementName, isMirror, showsImage, solveRay, type RayGeometry, type RaySpec } from "./diagrams.ts";

// Layout, in SVG units.
const WIDTH = 420;
const LEFT = 44; // room for the object's height label
const RIGHT = 24;
const TOP = 12;
const FONT = 13;
const CHAR = 7.2; // a character's rough width at FONT, for keeping labels apart
const OBJECT = 40; // the object's height
const MIN_OBJECT = 20; // the smallest the object gets, to make room for a large image
const MAX_IMAGE = 100; // the tallest image drawn
const ELEMENT_ROOM = 14; // the mirror or lens reaches this far past the tallest thing
/** An image farther than this many times the object's or C's distance is left off the drawing. */
const FAR = 3;
const SAG = 5; // a mirror's curve
const LENS_BULGE = 7;
const HEAD = { length: 8, half: 3.5 }; // an arrowhead
const DASH = "5 4";

type Point = { x: number; y: number };

const formatCm = (value: number) => `${String(Math.round(Math.abs(value) * 100) / 100)} cm`;
const round = (value: number) => Math.round(value * 100) / 100;
const at = (p: Point) => `${round(p.x)} ${round(p.y)}`;

/** The lines a ray takes, in the drawing's units. */
interface Ray {
  from: Point;
  hit: Point;
  /** The way it leaves the mirror or lens. */
  out: Point;
}

/** The SVG markup for a ray diagram. */
export function drawRay(spec: RaySpec): string {
  const g = solveRay(spec);
  if (typeof g === "string") throw new Error(g);
  const mirror = isMirror(spec.element);
  const showF = spec.focalLength !== null;

  const imageOnDrawing =
    showsImage(spec) && g.v !== null && g.m !== null && Math.abs(g.m) * MIN_OBJECT <= MAX_IMAGE && Math.abs(g.v) <= FAR * Math.max(Math.abs(g.u), 2 * Math.abs(g.f));

  // Along the axis, in cm: the pole or optical centre at 0.
  const marks = axisMarks(spec, g);
  const xs = [0, g.u, ...marks.map((m) => m.at), ...(imageOnDrawing ? [g.v!] : [])];
  const xMin = Math.min(...xs);
  const xMax = Math.max(...xs);
  const sx = (WIDTH - LEFT - RIGHT) / (xMax - xMin);
  const X = (cm: number) => LEFT + (cm - xMin) * sx;

  // Up the axis, in object heights.
  const objectPx = imageOnDrawing ? Math.min(OBJECT, Math.max(MIN_OBJECT, MAX_IMAGE / Math.abs(g.m!))) : OBJECT;
  const rays = showsImage(spec) ? standardRays(spec, g) : [];
  const tallest = Math.max(1, imageOnDrawing ? Math.abs(g.m!) : 0, ...rays.map((r) => Math.abs(r.hit.y)));
  const half = tallest * objectPx + ELEMENT_ROOM;
  const axisY = TOP + half;
  const Y = (heights: number) => axisY - heights * objectPx;
  const toPx = (p: Point): Point => ({ x: X(p.x), y: Y(p.y) });
  const box = { left: LEFT - 16, right: WIDTH - 8, top: axisY - half - 4, bottom: axisY + half + 4 };

  const parts: string[] = [];
  const labels = new Labels();
  const x0 = X(0);

  // The principal axis and its points.
  parts.push(`<path data-part="axis" d="M8 ${round(axisY)}L${WIDTH - 8} ${round(axisY)}" stroke-width="1"/>`);
  labels.add(x0 + (mirror ? 10 : 12), axisY + 17, mirror ? "P" : "O");
  // With the focal length unknown, the points keep their room on the drawing but aren't marked: they'd give it away.
  // A point's label moves aside when the object or image stands on it (the object at C, say).
  const feet = [X(g.u), ...(imageOnDrawing ? [X(g.v!)] : [])];
  for (const mark of showF ? marks : []) {
    const x = X(mark.at);
    parts.push(`<path d="M${round(x)} ${round(axisY - 4)}V${round(axisY + 4)}" stroke-width="1.5"/>`);
    labels.add(feet.some((foot) => Math.abs(foot - x) < 8) ? x + 11 : x, axisY + 17, mark.label);
  }

  // The mirror or lens.
  parts.push(element(spec, x0, axisY, half));

  // The object, and its height if the Question gives it.
  const objectTop = { x: X(g.u), y: Y(1) };
  parts.push(arrow("object", { x: X(g.u), y: axisY }, objectTop, false));
  if (spec.objectHeight !== null) labels.add(X(g.u) - 6, (axisY + objectTop.y) / 2 + 4, formatCm(spec.objectHeight), "end");

  // The rays and the image.
  const imageTip = imageOnDrawing ? toPx({ x: g.v!, y: g.m! }) : null;
  const real = g.real === true;
  for (const ray of rays) {
    const from = toPx(ray.from);
    const hit = toPx(ray.hit);
    const out = { x: ray.out.x * sx, y: -ray.out.y * objectPx };
    parts.push(`<path data-part="ray-in" d="M${at(from)}L${at(hit)}"/>`, headAlong(from, hit, 0.5));
    let end: Point;
    if (imageTip && real) {
      // Through the image and a little past it.
      const t = Math.abs(out.x) > 1e-9 ? (imageTip.x - hit.x) / out.x : (imageTip.y - hit.y) / out.y;
      end = clip(hit, out, box, t * 1.3);
    } else {
      end = clip(hit, out, box);
    }
    parts.push(`<path data-part="ray-out" d="M${at(hit)}L${at(end)}"/>`, headAlong(hit, end, Math.min(0.45, 40 / distance(hit, end))));
    if (g.real === false) {
      // Traced back, dashed, to the virtual image.
      const back = imageTip ?? clip(hit, { x: -out.x, y: -out.y }, box);
      parts.push(`<path data-part="ray-back" d="M${at(hit)}L${at(back)}" stroke-dasharray="${DASH}" stroke-width="1.5"/>`);
    }
  }
  if (imageTip) parts.push(arrow("image", { x: imageTip.x, y: axisY }, imageTip, !real));

  // Distances below the drawing, then the focal length and any image off the drawing.
  let cursor = Math.max(axisY + half, labels.bottom()) + 4;
  const dimension = (from: number, to: number, value: number | null) => {
    const baseline = cursor + FONT;
    const y = baseline + 6;
    parts.push(`<path d="M${round(from)} ${round(y - 4)}V${round(y + 4)}M${round(from)} ${round(y)}H${round(to)}M${round(to)} ${round(y - 4)}V${round(y + 4)}" stroke-width="1"/>`);
    labels.add((from + to) / 2, baseline, value === null ? "?" : formatCm(value));
    cursor = y + 6;
  };
  dimension(X(g.u), x0, spec.objectDistance);
  if (imageTip) dimension(x0, imageTip.x, spec.imageDistance);
  const note = (words: string) => {
    labels.add(LEFT - 30, cursor + FONT + 2, words, "start");
    cursor += FONT + 6;
  };
  note(`Focal length: ${spec.focalLength === null ? "?" : formatCm(spec.focalLength)}`);
  if (showsImage(spec) && !imageTip) {
    const from = mirror ? "P" : "O";
    note(g.v === null ? "Image: at infinity" : spec.imageDistance === null ? "Image: off the drawing" : `Image: ${formatCm(spec.imageDistance)} from ${from}, off the drawing`);
  }

  const height = Math.max(cursor, labels.bottom()) + 8;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${round(height)}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" font-size="${FONT}">`,
    ...parts,
    `<g fill="currentColor" stroke="none">${labels.markup()}</g>`,
    "</svg>",
  ].join("");
}

/** The points on the axis, in cm: F and C for a mirror; F₁, F₂, 2F₁ and 2F₂ for a lens. */
function axisMarks(spec: RaySpec, g: RayGeometry): { at: number; label: string }[] {
  const marks = isMirror(spec.element)
    ? [
        { at: g.f, label: "F" },
        { at: 2 * g.f, label: "C" },
      ]
    : [
        { at: -Math.abs(g.f), label: "F₁" },
        { at: Math.abs(g.f), label: "F₂" },
        { at: -2 * Math.abs(g.f), label: "2F₁" },
        { at: 2 * Math.abs(g.f), label: "2F₂" },
      ];
  return marks;
}

/**
 * Two of the standard rays from the object's tip, in cm along and object
 * heights up. A mirror: parallel to the axis then through (or from) F, and
 * one through C or F, whichever meets the mirror lower and isn't straight up.
 * A lens: parallel then through (or from) F, and one straight through O.
 */
function standardRays(spec: RaySpec, g: RayGeometry): Ray[] {
  const { f, u } = g;
  const from = { x: u, y: 1 };
  /** The way from `hit` towards `towards`, leaving away from or through the element. */
  const leaving = (hit: Point, towards: Point): Point => {
    const d = { x: towards.x - hit.x, y: towards.y - hit.y };
    const forward = isMirror(spec.element) ? -1 : 1;
    return Math.sign(d.x) === forward ? d : { x: -d.x, y: -d.y };
  };
  const parallel: Ray = { from, hit: { x: 0, y: 1 }, out: leaving({ x: 0, y: 1 }, { x: f, y: 0 }) };
  if (!isMirror(spec.element)) return [parallel, { from, hit: { x: 0, y: 0 }, out: { x: -u, y: -1 } }];

  const throughC = { x: 0, y: (2 * f) / (2 * f - u) };
  const throughF = { x: 0, y: f / (f - u) };
  const candidates: Ray[] = [];
  // From the tip towards C: back along itself. Not when the object is at C (straight up).
  if (Math.abs(u - 2 * f) > 0.02 * Math.abs(f)) candidates.push({ from, hit: throughC, out: leaving(throughC, { x: 2 * f, y: 0 }) });
  // From the tip towards F: back parallel to the axis. Not when the object is at F.
  if (Math.abs(u - f) > 0.02 * Math.abs(f)) candidates.push({ from, hit: throughF, out: { x: -1, y: 0 } });
  const second = candidates.reduce((a, b) => (Math.abs(b.hit.y) < Math.abs(a.hit.y) ? b : a));
  return [parallel, second];
}

/** Where a line from `p` going `d` leaves the box, or its point at `t` if that comes first. */
function clip(p: Point, d: Point, box: { left: number; right: number; top: number; bottom: number }, t = Infinity): Point {
  const exits = [
    d.x > 0 ? (box.right - p.x) / d.x : d.x < 0 ? (box.left - p.x) / d.x : Infinity,
    d.y > 0 ? (box.bottom - p.y) / d.y : d.y < 0 ? (box.top - p.y) / d.y : Infinity,
  ];
  const s = Math.max(0, Math.min(t, ...exits));
  return { x: p.x + d.x * s, y: p.y + d.y * s };
}

const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y) || 1;

/** An arrowhead pointing from `a` to `b`, at `fraction` of the way. */
function headAlong(a: Point, b: Point, fraction: number): string {
  const tip = { x: a.x + (b.x - a.x) * fraction, y: a.y + (b.y - a.y) * fraction };
  return head(tip, { x: b.x - a.x, y: b.y - a.y });
}

function head(tip: Point, direction: Point): string {
  const length = Math.hypot(direction.x, direction.y) || 1;
  const d = { x: direction.x / length, y: direction.y / length };
  const base = { x: tip.x - d.x * HEAD.length, y: tip.y - d.y * HEAD.length };
  const left = { x: base.x - d.y * HEAD.half, y: base.y + d.x * HEAD.half };
  const right = { x: base.x + d.y * HEAD.half, y: base.y - d.x * HEAD.half };
  return `<path d="M${at(tip)}L${at(left)}L${at(right)}Z" fill="currentColor" stroke="none"/>`;
}

/** The object or image: an upright line on the axis with an arrowhead at its tip; dashed when virtual. */
function arrow(part: string, foot: Point, tip: Point, dashed: boolean): string {
  const dash = dashed ? ` stroke-dasharray="${DASH}"` : "";
  return `<path data-part="${part}" d="M${at(foot)}L${at(tip)}" stroke-width="2.5"${dash}/>${head(tip, { x: 0, y: tip.y - foot.y })}`;
}

/** A mirror (a shallow curve, hatched behind) or a lens, centred on the axis at x. */
function element(spec: RaySpec, x: number, axisY: number, half: number): string {
  const top = axisY - half;
  const bottom = axisY + half;
  if (isMirror(spec.element)) {
    // A concave mirror's edges lean towards the object; a convex mirror's away.
    const s = spec.element === "concave-mirror" ? SAG : -SAG;
    const curveX = (y: number) => x - s * ((y - axisY) / half) ** 2;
    const hatches: string[] = [];
    for (let y = top + 6; y <= bottom; y += 10) hatches.push(`M${round(curveX(y) + 2)} ${round(y)}l6 -6`);
    return `<path data-part="element" d="M${round(x - s)} ${round(top)}Q${round(x + s)} ${round(axisY)} ${round(x - s)} ${round(bottom)}" stroke-width="2.5"/><path d="${hatches.join("")}" stroke-width="1"/>`;
  }
  if (spec.element === "convex-lens") {
    const c = LENS_BULGE * 2;
    return `<path data-part="element" d="M${round(x)} ${round(top)}Q${round(x + c)} ${round(axisY)} ${round(x)} ${round(bottom)}Q${round(x - c)} ${round(axisY)} ${round(x)} ${round(top)}Z"/>`;
  }
  // A concave lens: thin in the middle, wide at the edges.
  const w = LENS_BULGE;
  return `<path data-part="element" d="M${round(x - w)} ${round(top)}H${round(x + w)}Q${round(x - w + 4)} ${round(axisY)} ${round(x + w)} ${round(bottom)}H${round(x - w)}Q${round(x + w - 4)} ${round(axisY)} ${round(x - w)} ${round(top)}Z"/>`;
}

/** Labels, kept inside the drawing and moved down a line when one would cover another. */
class Labels {
  private placed: { left: number; right: number; top: number; bottom: number; x: number; y: number; text: string; anchor: string }[] = [];

  add(x: number, y: number, text: string, anchor: "middle" | "start" | "end" = "middle") {
    if (text === "") return;
    const width = text.length * CHAR;
    const offset = anchor === "middle" ? width / 2 : anchor === "end" ? width : 0;
    // Inside the drawing, left and right.
    const left = Math.min(Math.max(x - offset, 2), WIDTH - 2 - width);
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

  bottom() {
    return Math.max(0, ...this.placed.map((p) => p.bottom));
  }

  markup() {
    return this.placed.map((p) => `<text x="${round(p.x)}" y="${round(p.y)}" text-anchor="${p.anchor}">${p.text}</text>`).join("");
  }
}

/** What the drawing shows, in words, for screen readers: only the values the Question gives. */
export function describeRay(spec: RaySpec): string {
  const g = solveRay(spec);
  if (typeof g === "string") throw new Error(g);
  const mirror = isMirror(spec.element);
  const name = elementName(spec.element);
  const focal = spec.focalLength === null ? "of unknown focal length" : `of focal length ${formatCm(spec.focalLength)}`;
  const tall = spec.objectHeight === null ? "" : ` ${formatCm(spec.objectHeight)} tall`;
  const where = spec.objectDistance === null ? " in front of it, at an unknown distance" : ` ${formatCm(spec.objectDistance)} in front of it`;
  const setting = `Ray diagram: a ${name} ${focal}, with an object${tall}${where}.`;
  if (!showsImage(spec)) return setting;

  const rays = mirror ? "The reflected rays" : "The refracted rays";
  if (g.v === null) return `${setting} ${rays} come out parallel: the image is at infinity.`;
  const nature = g.real ? "a real, inverted image" : "a virtual, upright image";
  const given = spec.imageDistance === null ? null : formatCm(spec.imageDistance);
  const side = mirror
    ? g.real
      ? given ? `${given} in front of the mirror` : "in front of the mirror"
      : given ? `${given} behind the mirror` : "behind the mirror"
    : g.real
      ? given ? `${given} from the lens, on the other side` : "on the other side of the lens"
      : given ? `${given} from the lens, on the object's side` : "on the object's side of the lens";
  return `${setting} ${rays} ${g.real ? "meet in" : "appear to come from"} ${nature} ${side}.`;
}
