// Diagram Specs (CONTEXT.md: Diagram Spec, docs/adr/0005): what the AI writes
// when a Question needs a Diagram. The AI never draws; Uttar checks the Diagram
// Spec here and draws it itself (drawCircuit.ts, drawRay.ts, and the geometry
// drawings). A Diagram Spec holds only numbers, booleans and short names from a
// fixed pattern, so nothing the model writes is ever put into the page as text
// or markup.

import { z } from "zod";
import { HeightsSpec, TangentsSpec, TriangleSpec } from "./geometry.ts";

/** The kinds of Diagram Uttar can draw. The app tells the Worker which ones it can show. */
export const DiagramKind = z.enum(["circuit", "ray", "triangle", "heights", "tangents"]);
export type DiagramKind = z.infer<typeof DiagramKind>;

/** "R1" to "R99", drawn as R₁ … R₉₉. */
export const ResistorName = z.string().regex(/^R[1-9]\d?$/);

const MAX_RESISTORS = 8;
/** Resistors from one end of the network to the other, so the drawing stays readable on a 360 px phone. */
export const MAX_WIDE = 4;

/**
 * A circuit as in NCERT Class 10 Science Chapter 11: a battery, a plug key,
 * resistors in series and parallel, an ammeter in the main line and a
 * voltmeter across one resistor. The network is a series of blocks; each block
 * is one or more parallel branches; each branch is resistors in series. A value
 * of null is unknown, shown as "?", for the Student to find.
 */
export const CircuitSpec = z
  .strictObject({
    kind: z.literal("circuit"),
    batteryVolts: z.number().positive().max(1000).nullable(),
    resistors: z
      .array(z.strictObject({ name: ResistorName, ohms: z.number().positive().max(1_000_000).nullable() }))
      .min(1)
      .max(MAX_RESISTORS),
    blocks: z
      .array(z.strictObject({ branches: z.array(z.array(ResistorName).min(1).max(3)).min(1).max(4) }))
      .min(1)
      .max(4),
    ammeter: z.boolean(),
    voltmeterAcross: ResistorName.nullable(),
    key: z.boolean(),
  })
  .superRefine((spec, context) => {
    const names = spec.resistors.map((r) => r.name);
    const used = spec.blocks.flatMap((block) => block.branches.flat());
    const problem = (message: string) => context.addIssue({ code: "custom", message });
    if (new Set(names).size !== names.length) problem("Each resistor needs its own name.");
    for (const name of new Set(used)) {
      if (!names.includes(name)) problem(`${name} is not one of the resistors.`);
      else if (used.filter((u) => u === name).length > 1) problem(`${name} is in the circuit more than once.`);
    }
    for (const name of names) if (!used.includes(name)) problem(`${name} is not in the circuit.`);
    const wide = spec.blocks.reduce((sum, block) => sum + Math.max(...block.branches.map((b) => b.length)), 0);
    if (wide > MAX_WIDE) problem(`A circuit can be at most ${MAX_WIDE} resistors wide.`);
    if (spec.voltmeterAcross !== null && !names.includes(spec.voltmeterAcross)) {
      problem("The voltmeter must be across one of the resistors.");
    }
  });
export type CircuitSpec = z.infer<typeof CircuitSpec>;

/** The mirrors and lenses a ray diagram can have: one at a time. */
export const RayElement = z.enum(["concave-mirror", "convex-mirror", "convex-lens", "concave-lens"]);
export type RayElement = z.infer<typeof RayElement>;

export const isMirror = (element: RayElement) => element.endsWith("mirror");
/** "concave mirror" */
export const elementName = (element: RayElement) => element.replace("-", " ");

/** An object nearer than this many focal lengths, or farther than MAX_OBJECT_FOCAL_LENGTHS, crowds the drawing. */
export const MIN_OBJECT_FOCAL_LENGTHS = 0.2;
export const MAX_OBJECT_FOCAL_LENGTHS = 6;

/**
 * A ray diagram as in NCERT Class 10 Science Chapter 9: one mirror or lens on
 * the principal axis, an object standing on the axis to its left, and, if the
 * Question gives it away (showImage, or a given image distance), the image and
 * the rays that form it. Distances are in
 * cm with their signs in the New Cartesian sign convention (from the pole or
 * optical centre, positive along the incident light), so the object distance is
 * negative. A value of null is unknown, shown as "?", for the Student to find;
 * Uttar works out the missing one of focal length, object distance and image
 * distance to draw it.
 */
export const RaySpec = z
  .strictObject({
    kind: z.literal("ray"),
    element: RayElement,
    focalLength: z.number().min(-200).max(200).refine((f) => f !== 0).nullable(),
    objectDistance: z.number().negative().min(-500).nullable(),
    objectHeight: z.number().positive().max(100).nullable(),
    imageDistance: z.number().min(-5000).max(5000).refine((v) => v !== 0).nullable(),
    showImage: z.boolean(),
  })
  .superRefine((spec, context) => {
    const problem = (message: string) => context.addIssue({ code: "custom", message });
    const solved = solveRay(spec);
    if (typeof solved === "string") return problem(solved);
    const distance = Math.abs(solved.u / solved.f);
    if (distance < MIN_OBJECT_FOCAL_LENGTHS - 1e-9 || distance > MAX_OBJECT_FOCAL_LENGTHS + 1e-9) {
      problem(
        `The object must be between ${MIN_OBJECT_FOCAL_LENGTHS} and ${MAX_OBJECT_FOCAL_LENGTHS} focal lengths from the mirror or lens, so the drawing stays readable.`,
      );
    }
  });
export type RaySpec = z.infer<typeof RaySpec>;

/** Whether the drawing shows the image and its rays: asked for, or given away by the image distance. */
export const showsImage = (spec: Pick<RaySpec, "showImage" | "imageDistance">) => spec.showImage || spec.imageDistance !== null;

/** Where everything is, in cm with New Cartesian signs; the magnification is the image's height over the object's. */
export interface RayGeometry {
  f: number;
  u: number;
  /** null when the image is at infinity (the object at F). */
  v: number | null;
  m: number | null;
  /** Whether the image is real; null at infinity. */
  real: boolean | null;
}

const tidy = (value: number) => Math.round(value * 1e6) / 1e6;
const twoPlaces = (value: number) => String(Math.round(value * 100) / 100);
const near = (a: number, b: number) => Math.abs(a - b) <= 1e-3 * Math.max(Math.abs(a), Math.abs(b));

/**
 * Works out the missing one of focal length, object distance and image distance
 * with the mirror formula (1/v + 1/u = 1/f) or lens formula (1/v - 1/u = 1/f),
 * and checks the given ones against it and the sign convention; or says what is wrong.
 */
export function solveRay(
  spec: Pick<RaySpec, "element" | "focalLength" | "objectDistance" | "imageDistance">,
): RayGeometry | string {
  const { element, focalLength: givenF, objectDistance: givenU, imageDistance: givenV } = spec;
  const mirror = isMirror(element);
  const name = elementName(element);
  const converging = element === "concave-mirror" || element === "convex-lens";
  // A concave mirror's focus is in front of it (negative); a convex lens's beyond it (positive).
  const fSignFits = (f: number) => (element === "concave-mirror" || element === "concave-lens" ? f < 0 : f > 0);

  if (givenF !== null && !fSignFits(givenF)) {
    return `A ${name}'s focal length is ${fSignFits(-1) ? "negative" : "positive"} (New Cartesian sign convention).`;
  }
  if (givenU !== null && givenU >= 0) return "The object distance is negative (New Cartesian sign convention).";
  if (givenV !== null && element === "convex-mirror" && givenV < 0) {
    return "A convex mirror only forms a virtual image, behind it: the image distance is positive.";
  }
  if (givenV !== null && element === "concave-lens" && givenV > 0) {
    return "A concave lens only forms a virtual image, on the object's side: the image distance is negative.";
  }
  if ([givenF, givenU, givenV].filter((value) => value !== null).length < 2) {
    return "Give at least two of the focal length, object distance and image distance.";
  }

  // 1/v = 1/f - 1/u (mirror) or 1/f + 1/u (lens).
  let f: number;
  let u: number;
  if (givenF !== null && givenU !== null) {
    f = givenF;
    u = givenU;
  } else if (givenF !== null) {
    f = givenF;
    const inverse = mirror ? 1 / f - 1 / givenV! : 1 / givenV! - 1 / f;
    if (Math.abs(inverse) < 1e-9) return "These distances would put the object at infinity.";
    u = tidy(1 / inverse);
    if (u >= 0) return `These distances would put the object behind the ${name}.`;
  } else {
    u = givenU!;
    const inverse = mirror ? 1 / givenV! + 1 / u : 1 / givenV! - 1 / u;
    if (Math.abs(inverse) < 1e-9) return `No ${name} forms an image there.`;
    f = tidy(1 / inverse);
    if (!fSignFits(f)) return `These distances would need a focal length of ${twoPlaces(f)} cm, which a ${name} can't have.`;
  }

  // The object at F: the rays leave parallel and the image is at infinity.
  const atF = converging && near(u, mirror ? f : -f);
  if (atF) {
    if (givenV !== null) return "With the object at F the image is at infinity: give no image distance.";
    return { f, u, v: null, m: null, real: null };
  }
  const v = tidy(1 / (mirror ? 1 / f - 1 / u : 1 / f + 1 / u));
  if (givenV !== null && givenF !== null && givenU !== null && Math.abs(givenV - v) > 0.02 * Math.abs(v) + 0.05) {
    return `The image distance disagrees with the ${mirror ? "mirror" : "lens"} formula: it should be ${twoPlaces(v)} cm.`;
  }
  const m = tidy(mirror ? -v / u : v / u);
  return { f, u, v, m, real: mirror ? v < 0 : v > 0 };
}

/** The Chapters, by Subject, whose Questions may have each kind of Diagram. */
export const DIAGRAM_CHAPTERS: Record<DiagramKind, Record<string, readonly string[]>> = {
  circuit: {
    "10-science": ["Ch 11: Electricity"],
    "12-phy": ["Ch 3: Current Electricity"],
  },
  ray: {
    "10-science": ["Ch 9: Light – Reflection and Refraction"],
    "12-phy": ["Ch 9: Ray Optics and Optical Instruments"],
  },
  triangle: {
    "10-math-std": ["Ch 6: Triangles"],
    "10-math-basic": ["Ch 6: Triangles"],
  },
  heights: {
    "10-math-std": ["Ch 9: Some Applications of Trigonometry"],
    "10-math-basic": ["Ch 9: Some Applications of Trigonometry"],
  },
  tangents: {
    "10-math-std": ["Ch 10: Circles"],
    "10-math-basic": ["Ch 10: Circles"],
  },
};

/** The kinds of Diagram that fit a paper on these Chapters of a Subject. */
export function diagramKindsFor(subjectId: string, chapters: readonly string[]): DiagramKind[] {
  return DiagramKind.options.filter((kind) => (DIAGRAM_CHAPTERS[kind][subjectId] ?? []).some((c) => chapters.includes(c)));
}

/** A Question's Diagram Spec. */
export const DiagramSpec = z.discriminatedUnion("kind", [CircuitSpec, RaySpec, TriangleSpec, HeightsSpec, TangentsSpec]);
export type DiagramSpec = z.infer<typeof DiagramSpec>;
