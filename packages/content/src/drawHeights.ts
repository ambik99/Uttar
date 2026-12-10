// Draws a heights-and-distances Diagram Spec as SVG (CONTEXT.md: Diagram,
// docs/adr/0005), in the style of NCERT Class 10 Mathematics Chapter 9: level
// ground, an upright tower with a right angle at its foot, and a line of sight
// from each point on the ground to the top, with its angle of elevation (at the
// point) or depression (at the top, from a dashed horizontal line). Drawn to
// one scale for both directions, so the angles look as they are. Every word is
// written here from the Diagram Spec's numbers, checked names and labels, so
// the markup is safe to put into the page; lines and text use currentColor.

import { measureLabel, solveHeights, type HeightsSpec, type Measure } from "./geometry.ts";
import { FONT, Labels, at, round, type Point } from "./svgParts.ts";

const WIDTH = 420;
const SIDE = 34; // room beyond the farthest point
const LABEL_SIDE = 74; // room for the height's label beside the tower
const TOP = 28; // room above the top for its name
const MAX_HEIGHT = 210; // the tallest a tower is drawn
const MIN_WIDTH = 120; // the narrowest the ground is drawn, so labels fit
const ARC = 26; // an angle's arc
const RIGHT_ANGLE = 9;
const DASH = "5 4";

const rad = (degrees: number) => (degrees * Math.PI) / 180;

/** An arc of radius `radius` round `centre`, from angle `from` to `to` (radians, y up), and a point beyond it for the label. */
function arc(centre: Point, from: number, to: number, radius = ARC): { path: string; label: Point } {
  const p = (a: number, r = radius) => ({ x: centre.x + r * Math.cos(a), y: centre.y - r * Math.sin(a) });
  const sweep = to > from ? 0 : 1;
  const middle = (from + to) / 2;
  return { path: `<path d="M${at(p(from))}A${radius} ${radius} 0 0 ${sweep} ${at(p(to))}" stroke-width="1.5"/>`, label: p(middle, radius + 16) };
}

/** The SVG markup for a heights-and-distances Diagram. */
export function drawHeights(spec: HeightsSpec): string {
  const solved = solveHeights(spec);
  if (typeof solved === "string") throw new Error(solved);
  const { height, fromFoot } = solved;
  const sideOf = (s: "left" | "right") => Math.max(0, ...spec.points.flatMap((p, i) => (p.side === s ? [fromFoot[i]!] : [])));
  const left = sideOf("left");
  const right = sideOf("right");
  // The height's label goes on the side with no points; with points on both sides, on the right.
  const labelRight = right === 0 || left > 0;
  const roomLeft = left > 0 ? SIDE : labelRight ? SIDE : LABEL_SIDE;
  const roomRight = right > 0 ? SIDE : labelRight ? LABEL_SIDE : SIDE;
  const scale = Math.min((WIDTH - roomLeft - roomRight) / Math.max(left + right, 1e-9), MAX_HEIGHT / height);
  // A very tall, close tower: keep the ground wide enough for its labels.
  const groundWidth = Math.max((left + right) * scale, MIN_WIDTH);
  const footX = roomLeft + (WIDTH - roomLeft - roomRight - groundWidth) / 2 + (left / Math.max(left + right, 1e-9)) * groundWidth;
  const groundY = TOP + height * scale;
  const xScale = groundWidth / Math.max((left + right) * scale, 1e-9);
  const pointX = (i: number) => footX + (spec.points[i]!.side === "left" ? -1 : 1) * fromFoot[i]! * scale * xScale;
  const top = { x: footX, y: TOP };

  const parts: string[] = [];
  const labels = new Labels(WIDTH);
  const xs = [footX, ...spec.points.map((_, i) => pointX(i))];
  parts.push(`<path d="M${round(Math.min(...xs) - 20)} ${round(groundY)}H${round(Math.max(...xs) + 20)}"/>`);
  parts.push(`<path data-part="tower" d="M${at({ x: footX, y: groundY })}V${round(TOP)}" stroke-width="4"/>`);
  // The right angle at the foot, on the side of the points.
  const towards = spec.points[0]!.side === "left" ? -1 : 1;
  parts.push(
    `<path data-part="right-angle" d="M${round(footX + towards * RIGHT_ANGLE)} ${round(groundY)}V${round(groundY - RIGHT_ANGLE)}H${round(footX + towards * 2)}" stroke-width="1.5"/>`,
  );

  labels.add(footX, TOP - 10, spec.top);
  labels.add(footX, groundY + 17, spec.foot);
  const heightLabel = measureLabel(spec.height, spec.unit);
  if (heightLabel) labels.add(footX + (labelRight ? 10 : -10), (TOP + groundY) / 2 + 4, heightLabel, labelRight ? "start" : "end");

  let arcsAtTop = 0;
  spec.points.forEach((point, i) => {
    const x = pointX(i);
    const ground = { x, y: groundY };
    parts.push(`<path data-part="sight" d="M${at(ground)}L${at(top)}"/>`);
    labels.add(x, groundY + 17, point.name);
    // The distance from the foot, or from the nearer point, under its stretch of ground.
    const before = spec.points.slice(0, i).find((p) => p.side === point.side);
    const fromX = before ? pointX(spec.points.indexOf(before)) : footX;
    labels.add((x + fromX) / 2, groundY + 36, measureLabel(point.distance, spec.unit));

    // The angle between the line of sight and the ground (at the point) or the horizontal (at the top).
    const slope = Math.atan2(groundY - TOP, Math.abs(footX - x));
    const angleLabel = measureLabel(point.angle, "°");
    if (point.from === "ground") {
      // At the point, between the ground towards the tower and the line of sight.
      const base = point.side === "left" ? 0 : Math.PI;
      const up = point.side === "left" ? slope : Math.PI - slope;
      const { path, label } = arc(ground, base, up);
      parts.push(path);
      labels.add(label.x, label.y + 4, angleLabel);
    } else {
      // At the top, between a dashed horizontal towards the point and the line of sight down to it.
      parts.push(`<path data-part="horizontal" d="M${at(top)}H${round(x)}" stroke-width="1.5" stroke-dasharray="${DASH}"/>`);
      const base = point.side === "left" ? Math.PI : 0;
      const down = point.side === "left" ? Math.PI + slope : -slope;
      // A second angle at the top gets a wider arc, so the two stay apart.
      const radius = ARC + 22 * arcsAtTop++;
      parts.push(arc(top, base, down, radius).path);
      // Its label goes in the wedge between its line and the next shallower line on its side, clear of both.
      const shallower = Math.max(
        0,
        ...spec.points.flatMap((other, j) =>
          other.side === point.side && j !== i ? [Math.atan2(groundY - TOP, Math.abs(footX - pointX(j)))] : [],
        ).filter((s) => s < slope),
      );
      const middle = (shallower + slope) / 2;
      const towardsPoint = point.side === "left" ? -1 : 1;
      labels.add(top.x + towardsPoint * (radius + 16) * Math.cos(middle), top.y + (radius + 16) * Math.sin(middle) + 4, angleLabel);
    }
  });

  const height_ = Math.max(labels.bottom(), groundY + 20) + 8;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${round(height_)}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" font-size="${FONT}">`,
    ...parts,
    `<g fill="currentColor" stroke="none">${labels.markup()}</g>`,
    "</svg>",
  ].join("");
}

/** A Measure in words: "10 m", "h", or `unknown` for "?" and none. */
function words(measure: Measure, unit: string, unknown: string): string {
  const label = measureLabel(measure, unit);
  return label === "" || label === "?" ? unknown : label;
}

/** What the drawing shows, in words, for screen readers: only the labels it shows. */
export function describeHeights(spec: HeightsSpec): string {
  const height =
    spec.height.show === "none" ? "" : spec.height.show === "?" ? " of unknown height" : ` of height ${measureLabel(spec.height, spec.unit)}`;
  const sentences = [`Heights and distances: a ${spec.object} ${spec.top}${spec.foot}${height} on level ground.`];
  spec.points.forEach((point, i) => {
    const before = spec.points.slice(0, i).find((p) => p.side === point.side);
    const other = i > 0 && !before ? ", on the other side" : "";
    const reference = before ? `beyond ${before.name}` : `from its foot ${spec.foot}`;
    const distance =
      point.distance.show === "none" ? "" : point.distance.show === "?" ? `, an unknown distance ${reference}` : `, ${measureLabel(point.distance, spec.unit)} ${reference}`;
    const angle = words(point.angle, "°", "unknown");
    if (point.from === "ground") {
      sentences.push(i === 0 ? `From ${point.name}${distance}, the angle of elevation of its top ${spec.top} is ${angle}.` : `From ${point.name}${other}${distance}, it is ${angle}.`);
    } else {
      sentences.push(i === 0 ? `From its top ${spec.top}, the angle of depression of ${point.name}${distance}, is ${angle}.` : `Of ${point.name}${other}${distance}, it is ${angle}.`);
    }
  });
  return sentences.join(" ");
}
