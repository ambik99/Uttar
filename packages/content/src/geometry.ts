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
  // An angle is never written as a surd.
  return unit === "°" ? `${Math.round(measure.value! * 100) / 100}°` : `${formatLength(measure.value!)} ${unit}`;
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

const deg = (radians: number) => (radians * 180) / Math.PI;
const sin = (degrees: number) => Math.sin((degrees * Math.PI) / 180);
const cos = (degrees: number) => Math.cos((degrees * Math.PI) / 180);
const names = (list: string[]) => new Set(list).size === list.length;

// Triangles (Ch 6: Triangles).

const TRIANGLE_DISAGREE = "These sides and angles can't all be true together.";

/**
 * A line DE parallel to the third side BC, with D on AB and E on AC: the
 * figure of the Basic Proportionality Theorem. Each part is a Measure.
 */
const Parallel = z.strictObject({
  d: PointName,
  e: PointName,
  ad: Measure,
  db: Measure,
  ae: Measure,
  ec: Measure,
  de: Measure,
});

/**
 * A triangle ABC. `sides` are AB, BC and CA and `angles` those at A, B and C,
 * in the order of `vertices`. A right angle is drawn with its square.
 */
export const TriangleSpec = z
  .strictObject({
    kind: z.literal("triangle"),
    unit: z.enum(["cm", "m"]),
    vertices: z.tuple([PointName, PointName, PointName]),
    sides: z.tuple([Measure, Measure, Measure]),
    angles: z.tuple([Measure, Measure, Measure]),
    parallel: Parallel.nullable(),
  })
  .superRefine((spec, context) => {
    const problem = (message: string) => context.addIssue({ code: "custom", message });
    if (!names([...spec.vertices, ...(spec.parallel ? [spec.parallel.d, spec.parallel.e] : [])])) problem("Each point needs its own name.");
    const solved = solveTriangle(spec);
    if (typeof solved === "string") problem(solved);
  });
export type TriangleSpec = z.infer<typeof TriangleSpec>;

/** A whole triangle: sides AB, BC, CA, angles at A, B, C, and AD/AB for a parallel line. */
export interface SolvedTriangle {
  sides: [number, number, number];
  angles: [number, number, number];
  ratio: number;
}

type Partial3 = [number | null, number | null, number | null];

/**
 * The whole triangle from the values that are known, picking pleasant values
 * for what nothing fixes, or what can't be true. Side i joins vertices i and
 * i + 1, so the angle at vertex k is opposite side k + 1.
 */
export function solveTriangle(spec: Pick<TriangleSpec, "sides" | "angles" | "parallel">): SolvedTriangle | string {
  const sides = spec.sides.map((s) => s.value) as Partial3;
  const angles = spec.angles.map((a) => a.value) as Partial3;
  const p = spec.parallel;
  const known = (m: Measure | undefined) => m?.value ?? null;
  const parts = { ad: known(p?.ad), db: known(p?.db), ae: known(p?.ae), ec: known(p?.ec), de: known(p?.de) };

  const knownSides = sides.filter((s): s is number => s !== null);
  if (knownSides.length === 3 && knownSides.some((s) => 2 * s >= knownSides.reduce((a, b) => a + b) - 1e-9)) {
    return "Each side must be shorter than the other two together.";
  }
  const knownAngles = angles.filter((a): a is number => a !== null);
  const angleSum = knownAngles.reduce((a, b) => a + b, 0);
  if (knownAngles.length === 3 ? !close(angleSum, 180) : angleSum >= 180) return "The angles must add up to 180°.";

  // Every known value must agree with the whole triangle, which must hold together: known values are never
  // overwritten, so the sine rule and the angle sum are checked too.
  const agrees = (given: number | null, value: number) => given === null || Math.abs(given - value) <= 0.02 * Math.abs(value) + 0.01;
  const fits = (solved: SolvedTriangle) => {
    const [ab, bc, ca] = solved.sides;
    const t = solved.ratio;
    // With the angle sum, one ratio of each side to the sine of its opposite angle (the sine rule) makes a triangle.
    const ratios = [0, 1, 2].map((k) => solved.sides[(k + 1) % 3]! / sin(solved.angles[k]!));
    const holds = ratios.every((r) => close(r, ratios[0]!));
    return (
      holds &&
      close(solved.angles.reduce((x, y) => x + y), 180) &&
      sides.every((s, i) => agrees(s, solved.sides[i]!)) &&
      angles.every((a, i) => agrees(a, solved.angles[i]!)) &&
      agrees(parts.ad, t * ab) &&
      agrees(parts.db, (1 - t) * ab) &&
      agrees(parts.ae, t * ca) &&
      agrees(parts.ec, (1 - t) * ca) &&
      agrees(parts.de, t * bc)
    );
  };
  return complete({ sides: [...sides], angles: [...angles], ratio: null }, parts, fits, 0);
}

type Parts = Record<"ad" | "db" | "ae" | "ec" | "de", number | null>;

interface Working {
  sides: Partial3;
  angles: Partial3;
  ratio: number | null;
}

/** Fills in what the known values fix, then picks a value for one unknown and tries again. */
function complete(w: Working, parts: Parts, fits: (solved: SolvedTriangle) => boolean, depth: number): SolvedTriangle | string {
  if (!infer(w, parts)) return TRIANGLE_DISAGREE;
  if (w.sides.every((s) => s !== null) && w.angles.every((a) => a !== null) && w.ratio !== null) {
    const solved = { sides: w.sides as SolvedTriangle["sides"], angles: w.angles as SolvedTriangle["angles"], ratio: w.ratio };
    return fits(solved) ? solved : TRIANGLE_DISAGREE;
  }
  if (depth > 5) return TRIANGLE_DISAGREE;
  // Pleasant picks: an angle between two known sides first, then angles shared equally, then the ratio, then a side.
  const unknownAngles = [0, 1, 2].filter((k) => w.angles[k] === null);
  const left = 180 - w.angles.reduce<number>((a, b) => a + (b ?? 0), 0);
  const between = (k: number) => w.sides[k] !== null && w.sides[(k + 2) % 3] !== null;
  // Two sides and an angle not between them can make two triangles: try both angles the sine rule gives.
  const pair = [0, 1, 2].find((k) => w.angles[k] !== null && w.sides[(k + 1) % 3] !== null);
  const ambiguous = pair === undefined ? [] : unknownAngles.flatMap((k) => {
    const x = (w.sides[(k + 1) % 3] ?? NaN) * sin(w.angles[pair]!) / w.sides[(pair + 1) % 3]!;
    if (!(x <= 1)) return [];
    const acute = deg(Math.asin(x));
    return [acute, 180 - acute].map((value) => {
      const angles = [...w.angles] as Partial3;
      angles[k] = value;
      return { ...w, angles };
    });
  });
  const picks: Working[] = [
    ...ambiguous,
    ...[...unknownAngles].sort((a, b) => Number(between(b)) - Number(between(a))).map((k) => {
      const angles = [...w.angles] as Partial3;
      angles[k] = unknownAngles.length === 3 ? 60 : left / unknownAngles.length;
      return { ...w, angles };
    }),
    ...(w.ratio === null ? [{ ...w, ratio: 0.5 }] : []),
    ...[0, 1, 2].filter((i) => w.sides[i] === null).map((i) => {
      const sides = [...w.sides] as Partial3;
      sides[i] = 6;
      return { ...w, sides };
    }),
  ];
  const attempt = (pick: Working, at: number) => complete({ sides: [...pick.sides], angles: [...pick.angles], ratio: pick.ratio }, parts, fits, at);
  for (const pick of picks) {
    const solved = attempt(pick, depth + 1);
    if (typeof solved !== "string") return solved;
  }
  // The parallel line's parts can fix the ratio only through an equation (an angle with AD, EC and DE, say): look for it.
  if (depth === 0 && w.ratio === null && Object.values(parts).some((part) => part !== null)) {
    for (let t = 0.02; t < 0.99; t += 0.005) {
      const solved = attempt({ ...w, ratio: t }, 4);
      if (typeof solved !== "string") return solved;
    }
  }
  return TRIANGLE_DISAGREE;
}

/** Works out what the known values fix, in place; false if they can't make a triangle. */
function infer(w: Working, parts: Parts): boolean {
  const { sides: s, angles: a } = w;
  const opposite = (k: number) => (k + 1) % 3;
  for (let changed = true; changed; ) {
    changed = false;
    const set = <T extends (number | null)[]>(list: T, i: number, value: number) => {
      if (list[i] === null && Number.isFinite(value) && value > 0) {
        list[i] = value;
        changed = true;
      }
    };
    // The parallel line: AD = t·AB, DB = (1 − t)·AB, AE = t·CA, EC = (1 − t)·CA, DE = t·BC.
    const { ad, db, ae, ec, de } = parts;
    if (ad !== null && db !== null) set(s, 0, ad + db);
    if (ae !== null && ec !== null) set(s, 2, ae + ec);
    if (w.ratio === null) {
      const t =
        ad !== null && db !== null ? ad / (ad + db)
        : ae !== null && ec !== null ? ae / (ae + ec)
        : ad !== null && s[0] !== null ? ad / s[0]
        : db !== null && s[0] !== null ? 1 - db / s[0]
        : ae !== null && s[2] !== null ? ae / s[2]
        : ec !== null && s[2] !== null ? 1 - ec / s[2]
        : de !== null && s[1] !== null ? de / s[1]
        : null;
      if (t !== null) {
        if (!(t > 0 && t < 1)) return false;
        w.ratio = t;
        changed = true;
      }
    }
    const t = w.ratio;
    if (t !== null) {
      if (ad !== null) set(s, 0, ad / t);
      if (db !== null) set(s, 0, db / (1 - t));
      if (ae !== null) set(s, 2, ae / t);
      if (ec !== null) set(s, 2, ec / (1 - t));
      if (de !== null) set(s, 1, de / t);
    }
    // Angles add up to 180°.
    const missing = [0, 1, 2].filter((k) => a[k] === null);
    if (missing.length === 1) {
      const rest = 180 - a.reduce<number>((x, y) => x + (y ?? 0), 0);
      if (rest <= 0) return false;
      set(a, missing[0]!, rest);
    }
    for (let k = 0; k < 3; k++) {
      const [near1, near2, far] = [k, (k + 2) % 3, opposite(k)];
      // Two sides and the angle between them: the third side (the cosine rule).
      if (a[k] !== null && s[near1] !== null && s[near2] !== null) {
        set(s, far, Math.sqrt(s[near1]! ** 2 + s[near2]! ** 2 - 2 * s[near1]! * s[near2]! * cos(a[k]!)));
      }
      // Three sides: each angle.
      if (s[0] !== null && s[1] !== null && s[2] !== null && a[k] === null) {
        const c = (s[near1]! ** 2 + s[near2]! ** 2 - s[far]! ** 2) / (2 * s[near1]! * s[near2]!);
        if (Math.abs(c) >= 1) return false;
        set(a, k, deg(Math.acos(c)));
      }
    }
    // The sine rule, from the known angle with the longest known opposite side. An angle is worked out only
    // opposite a shorter side, so it must be acute; the angle sum and the cosine rule find the others.
    const pairs = [0, 1, 2].filter((k) => a[k] !== null && s[opposite(k)] !== null);
    if (pairs.length > 0) {
      const pair = pairs.reduce((best, k) => (s[opposite(k)]! > s[opposite(best)]! ? k : best));
      const ratio = s[opposite(pair)]! / sin(a[pair]!);
      for (let k = 0; k < 3; k++) {
        if (a[k] !== null) set(s, opposite(k), ratio * sin(a[k]!));
        else if (s[opposite(k)] !== null && s[opposite(k)]! < s[opposite(pair)]!) set(a, k, deg(Math.asin(s[opposite(k)]! / ratio)));
      }
    }
  }
  return true;
}

// Circles and tangents (Ch 10: Circles).

const TANGENTS_DISAGREE = "These lengths and angles can't all be true together.";
const PYTHAGORAS = "The radius, OP and the tangent's length must fit Pythagoras: OP² = r² + PT².";

/**
 * A circle with centre O, and one or two tangents to it from a point P
 * outside, touching it at the named points. `distance` is OP, `length` each
 * tangent's length, and with two tangents A and B, the angles APB and AOB.
 */
export const TangentsSpec = z
  .strictObject({
    kind: z.literal("tangents"),
    unit: z.enum(["cm", "m"]),
    centre: PointName,
    point: PointName,
    touches: z.array(PointName).min(1).max(2),
    radius: Measure,
    distance: Measure,
    length: Measure,
    angleAtPoint: Measure,
    angleAtCentre: Measure,
  })
  .superRefine((spec, context) => {
    const problem = (message: string) => context.addIssue({ code: "custom", message });
    if (!names([spec.centre, spec.point, ...spec.touches])) problem("Each point needs its own name.");
    const angled = [spec.angleAtPoint, spec.angleAtCentre].some((m) => m.value !== null || m.show !== "none");
    if (spec.touches.length === 1 && angled) problem("Only two tangents make the angles at P and O.");
    const solved = solveTangents(spec);
    if (typeof solved === "string") problem(solved);
  });
export type TangentsSpec = z.infer<typeof TangentsSpec>;

export interface SolvedTangents {
  radius: number;
  distance: number;
  length: number;
  /** ∠APB; with one tangent, twice ∠OPT. */
  angleAtPoint: number;
  angleAtCentre: number;
}

/** The radius, OP, the tangents' length and the angles from the known values, or what can't be true. */
export function solveTangents(spec: Pick<TangentsSpec, "radius" | "distance" | "length" | "angleAtPoint" | "angleAtCentre">): SolvedTangents | string {
  const [r, d, l] = [spec.radius.value, spec.distance.value, spec.length.value];
  if (r !== null && d !== null && r >= d) return "P must be outside the circle.";
  if (r !== null && d !== null && l !== null && !close(d * d, r * r + l * l)) return PYTHAGORAS;
  if (l !== null && d !== null && l >= d) return TANGENTS_DISAGREE;
  // Half the angle at P, from each value or pair that fixes it.
  const halves = [
    spec.angleAtPoint.value === null ? null : spec.angleAtPoint.value / 2,
    spec.angleAtCentre.value === null ? null : (180 - spec.angleAtCentre.value) / 2,
    r !== null && d !== null ? deg(Math.asin(r / d)) : null,
    r !== null && l !== null ? deg(Math.atan(r / l)) : null,
    l !== null && d !== null ? deg(Math.acos(l / d)) : null,
  ].filter((h): h is number => h !== null);
  const half = halves[0] ?? 30;
  if (!(half > 0 && half < 90) || halves.some((h) => Math.abs(h - half) > 0.5)) return TANGENTS_DISAGREE;
  // Then the size, from each length.
  const radii = [r, d === null ? null : d * sin(half), l === null ? null : l * Math.tan((half * Math.PI) / 180)].filter((x): x is number => x !== null);
  const radius = radii[0] ?? 3;
  if (radii.some((x) => !close(x, radius))) return TANGENTS_DISAGREE;
  return { radius, distance: radius / sin(half), length: radius / Math.tan((half * Math.PI) / 180), angleAtPoint: 2 * half, angleAtCentre: 180 - 2 * half };
}
