// Draws a circle-and-tangents Diagram Spec as SVG (CONTEXT.md: Diagram,
// docs/adr/0005), in the style of NCERT Class 10 Mathematics Chapter 10: the
// circle with its centre O, the point P outside it on the right, each tangent
// from P to where it touches, the radius to that point with the right angle
// between them, and OP. Drawn to scale. Every word is written here from the
// Diagram Spec's numbers, checked names and labels, so the markup is safe to
// put into the page; lines and text use currentColor.

import { measureLabel, solveTangents, type Measure, type TangentsSpec } from "./geometry.ts";
import { FONT, Labels, arc, at, beside, between, distance, plus, round, towards, type Point } from "./svgParts.ts";

const WIDTH = 420;
const SIDE = 40; // room either side for the names of O and P
const TOP = 26;
const MAX_HEIGHT = 200; // the circle's largest drawn diameter
const RIGHT_ANGLE = 8;

/** The SVG markup for a circle-and-tangents Diagram. */
export function drawTangents(spec: TangentsSpec): string {
  const solved = solveTangents(spec);
  if (typeof solved === "string") throw new Error(solved);
  const { radius: r, distance: d } = solved;
  const half = solved.angleAtPoint / 2; // ∠OPA
  const turn = ((90 - half) * Math.PI) / 180; // ∠AOP
  // O at the origin and P along the x-axis to its right (y up).
  const scale = Math.min((WIDTH - 2 * SIDE) / (r + d), MAX_HEIGHT / (2 * r));
  const left = (WIDTH - (r + d) * scale) / 2;
  const toSvg = (x: number, y: number): Point => ({ x: left + (x + r) * scale, y: TOP + (r - y) * scale });
  const o = toSvg(0, 0);
  const p = toSvg(d, 0);
  const touches = spec.touches.map((_, i) => toSvg(r * Math.cos(turn), (i === 0 ? 1 : -1) * r * Math.sin(turn)));
  const radiusPx = r * scale;

  const parts: string[] = [
    `<circle data-part="circle" cx="${round(o.x)}" cy="${round(o.y)}" r="${round(radiusPx)}"/>`,
    `<path data-part="op" d="M${at(o)}L${at(p)}" stroke-width="1.5"/>`,
  ];
  const labels = new Labels(WIDTH);
  labels.add(o.x - 6, o.y + FONT + 2, spec.centre, "end");
  labels.add(p.x + 8, p.y + FONT / 3, spec.point, "start");
  touches.forEach((t, i) => {
    parts.push(`<path data-part="tangent" d="M${at(p)}L${at(t)}"/>`);
    parts.push(`<path data-part="radius" d="M${at(o)}L${at(t)}" stroke-width="1.5"/>`);
    const toO = towards(t, o);
    const toP = towards(t, p);
    const size = Math.min(RIGHT_ANGLE, radiusPx / 4);
    parts.push(`<path data-part="right-angle" d="M${at(plus(t, toO, size))}L${at(plus(plus(t, toO, size), toP, size))}L${at(plus(t, toP, size))}" stroke-width="1.5"/>`);
    const out = plus(t, towards(o, t), 14);
    labels.add(out.x, out.y + FONT / 3, spec.touches[i]!);
  });

  const label = (m: Measure, unit: string = spec.unit) => measureLabel(m, unit);
  // The radius beside OA, away from P; the tangent's length beside PA, away from O; OP under its line.
  const first = touches[0]!;
  const radiusText = label(spec.radius);
  labels.add(...xy(beside(o, first, p, radiusText, 4)), radiusText);
  const lengthText = label(spec.length);
  labels.add(...xy(beside(p, first, o, lengthText, 4)), lengthText);
  const opText = label(spec.distance);
  const opAt = between(o, p, touches.length > 1 ? 0.62 : 0.5);
  labels.add(opAt.x, opAt.y + FONT + 2, opText);

  // With two tangents, the angle between them at P and between the radii at O, labelled in the upper half of each.
  if (touches.length > 1) {
    const atP = label(spec.angleAtPoint, "°");
    if (atP) {
      const radius = Math.min(26, distance(p, first) / 3);
      const halfRad = (half * Math.PI) / 180;
      parts.push(arc(p, Math.PI - halfRad, Math.PI + halfRad, round(radius)).path.replace("<path", '<path data-part="angle"'));
      const spot = { x: p.x - (radius + 14) * Math.cos(halfRad / 2), y: p.y - (radius + 14) * Math.sin(halfRad / 2) };
      labels.add(spot.x - atP.length * 2, spot.y, atP);
    }
    const atO = label(spec.angleAtCentre, "°");
    if (atO) {
      const radius = Math.min(22, radiusPx / 3);
      parts.push(arc(o, -turn, turn, round(radius)).path.replace("<path", '<path data-part="angle"'));
      const spot = { x: o.x + (radius + 12) * Math.cos(turn / 2), y: o.y - (radius + 12) * Math.sin(turn / 2) };
      labels.add(spot.x + atO.length * 2, spot.y + FONT / 3, atO);
    }
  }
  const dot = (q: Point, name: string) => `<circle data-part="${name}" cx="${round(q.x)}" cy="${round(q.y)}" r="2.5" fill="currentColor" stroke="none"/>`;
  parts.push(dot(o, "centre"), dot(p, "point"));

  const top = Math.min(labels.top(), o.y - radiusPx) - 6;
  const bottom = Math.max(labels.bottom(), o.y + radiusPx) + 6;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${round(top)} ${WIDTH} ${round(bottom - top)}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" font-size="${FONT}">`,
    ...parts,
    `<g fill="currentColor" stroke="none">${labels.markup()}</g>`,
    "</svg>",
  ].join("");
}

function xy(p: Point): [number, number] {
  return [p.x, p.y];
}

/** "is 12 cm", "= x", "is unknown", or null for a measure the drawing doesn't label. */
function phrase(measure: Measure, unit: string, verb: "is" | "="): string | null {
  const label = measureLabel(measure, unit);
  if (label === "") return null;
  if (label === "?") return "is unknown";
  return measure.show === "value" ? `${verb} ${label}` : `= ${label}`;
}

/** What the drawing shows, in words, for screen readers: only the labels it shows. */
export function describeTangents(spec: TangentsSpec): string {
  const { centre: o, point: p, touches } = spec;
  const radius = measureLabel(spec.radius, spec.unit);
  const withRadius = radius === "" ? "" : radius === "?" ? " and an unknown radius" : ` and radius ${radius}`;
  const tangents = touches.length > 1 ? `tangents ${p}${touches[0]} and ${p}${touches[1]}` : `a tangent ${p}${touches[0]}`;
  const op = phrase(spec.distance, spec.unit, "=");
  const where = op === null ? "" : `, where ${o}${p} ${op}`;
  const sentences = [`A circle with centre ${o}${withRadius}, and ${tangents} to it from ${p}${where}.`];
  const length = phrase(spec.length, spec.unit, "is");
  if (length) sentences.push(`${touches.length > 1 ? "Each tangent's" : "The tangent's"} length ${length}.`);
  if (touches.length > 1) {
    const [a, b] = touches;
    const angles = [
      [`angle ${a}${p}${b}`, phrase(spec.angleAtPoint, "°", "=")],
      [`angle ${a}${o}${b}`, phrase(spec.angleAtCentre, "°", "=")],
    ].flatMap(([name, said]) => (said ? [`${name} ${said}`] : []));
    if (angles.length > 0) {
      const sentence = angles.join(" and ");
      sentences.push(`${sentence[0]!.toUpperCase()}${sentence.slice(1)}.`);
    }
  }
  return sentences.join(" ");
}
