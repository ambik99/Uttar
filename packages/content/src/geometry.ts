// Geometry Diagram Specs for Class 10 Mathematics (CONTEXT.md: Diagram Spec,
// docs/adr/0005): heights and distances, triangles, and circles with
// tangents. Each length or angle is a Measure: its true value, for drawing to
// scale and checking, and how the drawing labels it. A label is the value, "?",
// nothing, or a short expression the Question uses ("x", "2x", "x + 2", "h",
// "θ"), so nothing the model writes is put into the page except from these
// fixed patterns.

import { z } from "zod";

/** A point's name: one capital letter. */
export const PointName = z.string().regex(/^[A-Z]$/);

/** A short expression for an unknown, as the Question writes it: "x", "2x", "x + 2", "3x − 1", "h", "θ". */
export const Expression = z.string().regex(/^(?:[1-9]\d?)?[a-zθ](?: [+−] [1-9]\d?)?$/);

/** How the drawing labels a Measure: its value, "?", nothing, or the Question's expression. */
export const Show = z.union([z.enum(["value", "?", "none"]), Expression]);
export type Show = z.infer<typeof Show>;

/**
 * A length or angle. `value` is its true value, for drawing to scale and
 * checking against the other values, or null when the Question doesn't fix it
 * (the drawing then picks one).
 */
export const Measure = z
  .strictObject({ value: z.number().positive().max(100_000).nullable(), show: Show })
  .refine((m) => m.show !== "value" || m.value !== null, { message: "A value shown as a number needs its number." });
export type Measure = z.infer<typeof Measure>;

const close = (a: number, b: number, tolerance = 0.02) => Math.abs(a - b) <= tolerance * Math.max(Math.abs(a), Math.abs(b));

/** 12 → "12", 4.5 → "4.5", 17.32 → "10√3", 14.14 → "10√2", otherwise two decimals. */
export function formatLength(value: number): string {
  const tenths = Math.round(value * 10) / 10;
  if (Math.abs(value - tenths) < 0.005) return String(tenths);
  for (const root of [3, 2]) {
    const times = value / Math.sqrt(root);
    const whole = Math.round(times);
    if (whole >= 1 && Math.abs(times - whole) < 0.01 * Math.max(1, whole)) return `${whole === 1 ? "" : whole}√${root}`;
  }
  return String(Math.round(value * 100) / 100);
}

/** The label a Measure gets: "12 cm", "30°", "?", "x", or "" for none. */
export function measureLabel(measure: Measure, unit: string): string {
  if (measure.show === "none") return "";
  if (measure.show === "?") return "?";
  if (measure.show !== "value") return measure.show;
  const number = formatLength(measure.value!);
  return unit === "°" ? `${number}°` : `${number} ${unit}`;
}

// Heights and distances (Ch 9: Some Applications of Trigonometry).

/** The angles of elevation and depression the Chapter uses. */
export const SIGHT_ANGLES = [30, 45, 60] as const;

/** Why a heights figure is refused: its numbers disagree. */
const HEIGHTS_DISAGREE = "These heights, distances and angles can't all be true together.";

const tan = (degrees: number) => Math.tan((degrees * Math.PI) / 180);

/** An angle of elevation or depression: the Chapter uses only 30°, 45° and 60°. */
const SightAngle = z.strictObject({ value: z.union(SIGHT_ANGLES.map((a) => z.literal(a))), show: Show });

/**
 * A tower, building or pole on level ground, with one or two points on the
 * ground from which its top is seen. A point's `distance` is from the one
 * before it on its side: the foot, or the nearer point. Its angle is one of
 * elevation (`from` the ground) or of depression (`from` the top), which are
 * equal, so only where the angle is marked differs.
 */
export const HeightsSpec = z
  .strictObject({
    kind: z.literal("heights"),
    /** What stands on the ground, for the description: the drawing is the same. */
    object: z.enum(["tower", "building", "pole", "tree"]),
    unit: z.enum(["m", "cm"]),
    top: PointName,
    foot: PointName,
    height: Measure,
    points: z
      .array(
        z.strictObject({
          name: PointName,
          side: z.enum(["left", "right"]),
          angle: SightAngle,
          distance: Measure,
          from: z.enum(["ground", "top"]),
        }),
      )
      .min(1)
      .max(2),
  })
  .superRefine((spec, context) => {
    const problem = (message: string) => context.addIssue({ code: "custom", message });
    const names = [spec.top, spec.foot, ...spec.points.map((p) => p.name)];
    if (new Set(names).size !== names.length) problem("Each point needs its own name.");
    const [first, second] = spec.points;
    if (first && second && first.side === second.side && second.angle.value >= first.angle.value) {
      problem("The farther point on a side sees the top at a smaller angle.");
    }
    const solved = solveHeights(spec);
    if (typeof solved === "string") problem(solved);
  });
export type HeightsSpec = z.infer<typeof HeightsSpec>;


/**
 * The tower's height and each point's distance from the foot, from whichever
 * values are known (any scale will do when none fixes it), or what can't be true.
 */
export function solveHeights(spec: Pick<HeightsSpec, "height" | "points">): { height: number; fromFoot: number[] } | string {
  // Each point sees the top at tan(angle) = height / its distance from the foot.
  const fromFootIfKnown: (number | null)[] = [];
  const candidates: number[] = spec.height.value === null ? [] : [spec.height.value];
  spec.points.forEach((point, i) => {
    const before = spec.points.slice(0, i).find((p) => p.side === point.side);
    const nearer = before ? fromFootIfKnown[spec.points.indexOf(before)] : 0;
    const known = point.distance.value === null || nearer === null || nearer === undefined ? null : nearer + point.distance.value;
    fromFootIfKnown.push(known);
    if (known !== null) candidates.push(known * tan(point.angle.value));
    // Two points on one side, only the gap known: height = gap / (cot θ₂ − cot θ₁).
    if (before && point.distance.value !== null && nearer === null) {
      candidates.push(point.distance.value / (1 / tan(point.angle.value) - 1 / tan(before.angle.value)));
    }
  });
  const height = candidates[0] ?? 10;
  if (candidates.some((c) => !close(c, height))) return HEIGHTS_DISAGREE;
  return { height, fromFoot: spec.points.map((p) => height / tan(p.angle.value)) };
}
