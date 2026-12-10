// The Diagram Spec schemas (CONTEXT.md: Diagram Spec): what the AI may ask Uttar to draw.

import { describe, expect, it } from "vitest";
import { CircuitSpec, DIAGRAM_CHAPTERS, Question, RaySpec, chaptersFor, diagramKindsFor, showsImage, solveRay } from "./index.ts";

/** Fig. 11.6 in NCERT Class 10 Science, roughly: R₁ in series with R₂ ∥ R₃. */
const mixed = {
  kind: "circuit",
  batteryVolts: 12,
  resistors: [
    { name: "R1", ohms: 4 },
    { name: "R2", ohms: 6 },
    { name: "R3", ohms: null },
  ],
  blocks: [{ branches: [["R1"]] }, { branches: [["R2"], ["R3"]] }],
  ammeter: true,
  voltmeterAcross: "R1",
  key: true,
};

const problems = (value: unknown) => CircuitSpec.safeParse(value).error?.issues.map((i) => i.message) ?? [];

describe("CircuitSpec", () => {
  it("accepts a battery, resistors in series and parallel, meters and a key, with unknown values as null", () => {
    expect(problems(mixed)).toEqual([]);
    expect(problems({ ...mixed, batteryVolts: null, voltmeterAcross: null, ammeter: false, key: false })).toEqual([]);
  });

  it("needs every resistor in the network exactly once", () => {
    expect(problems({ ...mixed, blocks: [{ branches: [["R1"]] }, { branches: [["R2"]] }] })).toContain(
      "R3 is not in the circuit.",
    );
    expect(problems({ ...mixed, blocks: [{ branches: [["R1"], ["R1"]] }, { branches: [["R2"], ["R3"]] }] })).toContain(
      "R1 is in the circuit more than once.",
    );
    expect(problems({ ...mixed, blocks: [{ branches: [["R1", "R9"]] }, { branches: [["R2"], ["R3"]] }] })).toContain(
      "R9 is not one of the resistors.",
    );
  });

  it("puts the voltmeter only across a resistor in the circuit", () => {
    expect(problems({ ...mixed, voltmeterAcross: "R7" })).toContain("The voltmeter must be across one of the resistors.");
  });

  it("takes only short resistor names and positive values, so nothing the model writes is drawn as text", () => {
    expect(problems({ ...mixed, resistors: [{ name: "<script>", ohms: 4 }, ...mixed.resistors.slice(1)] })).not.toEqual([]);
    expect(problems({ ...mixed, batteryVolts: -12 })).not.toEqual([]);
    expect(problems({ ...mixed, resistors: [{ name: "R1", ohms: 0 }, ...mixed.resistors.slice(1)] })).not.toEqual([]);
  });

  it("keeps a circuit small enough to draw on a phone", () => {
    const many = Array.from({ length: 9 }, (_, i) => ({ name: `R${i + 1}`, ohms: 1 }));
    expect(problems({ ...mixed, resistors: many, blocks: many.map((r) => ({ branches: [[r.name]] })) })).not.toEqual([]);
    // At most 4 resistors from one end of the network to the other, so labels stay readable at 360 px.
    const five = many.slice(0, 5);
    expect(problems({ ...mixed, resistors: five, blocks: [{ branches: [["R1", "R2", "R3"]] }, { branches: [["R4", "R5"]] }], voltmeterAcross: null })).toContain(
      "A circuit can be at most 4 resistors wide.",
    );
    const four = many.slice(0, 4);
    expect(problems({ ...mixed, resistors: four, blocks: [{ branches: [["R1", "R2", "R3"]] }, { branches: [["R4"]] }], voltmeterAcross: null })).toEqual([]);
  });
});

/** A concave mirror of focal length 15 cm with a 4 cm object 30 cm in front: the image is at C, 30 cm in front. */
const atC = {
  kind: "ray",
  element: "concave-mirror",
  focalLength: -15,
  objectDistance: -30,
  objectHeight: 4,
  imageDistance: -30,
  showImage: true,
} as const;

const rayProblems = (value: object) => RaySpec.safeParse({ ...atC, ...value }).error?.issues.map((i) => i.message) ?? [];

describe("RaySpec", () => {
  it("accepts each of the four elements with values that fit the mirror or lens formula", () => {
    expect(rayProblems({})).toEqual([]);
    // 1/v + 1/u = 1/f for a mirror; 1/v - 1/u = 1/f for a lens.
    expect(rayProblems({ element: "convex-mirror", focalLength: 15, objectDistance: -30, imageDistance: 10 })).toEqual([]);
    expect(rayProblems({ element: "convex-lens", focalLength: 10, objectDistance: -15, imageDistance: 30 })).toEqual([]);
    expect(rayProblems({ element: "concave-lens", focalLength: -15, objectDistance: -30, imageDistance: -10 })).toEqual([]);
  });

  it("takes unknown values as null, with any two of the focal length, object distance and image distance given", () => {
    expect(rayProblems({ imageDistance: null, showImage: false })).toEqual([]);
    expect(rayProblems({ focalLength: null })).toEqual([]);
    expect(rayProblems({ objectDistance: null })).toEqual([]);
    expect(rayProblems({ objectHeight: null })).toEqual([]);
    expect(rayProblems({ focalLength: null, imageDistance: null })).toContain(
      "Give at least two of the focal length, object distance and image distance.",
    );
  });

  it("rounds like a student: an image distance near the formula's is accepted", () => {
    // u = -25, f = -10: v = -16.67 cm.
    expect(rayProblems({ focalLength: -10, objectDistance: -25, imageDistance: -16.7 })).toEqual([]);
    expect(rayProblems({ focalLength: -10, objectDistance: -25, imageDistance: -20 })).toContain(
      "The image distance disagrees with the mirror formula: it should be -16.67 cm.",
    );
    expect(rayProblems({ element: "convex-lens", focalLength: 10, objectDistance: -15, imageDistance: 20 })).toContain(
      "The image distance disagrees with the lens formula: it should be 30 cm.",
    );
  });

  it("follows the New Cartesian sign convention", () => {
    expect(rayProblems({ focalLength: 15, imageDistance: null, showImage: false })).toContain(
      "A concave mirror's focal length is negative (New Cartesian sign convention).",
    );
    expect(rayProblems({ element: "convex-lens", focalLength: -10, imageDistance: null, showImage: false })).toContain(
      "A convex lens's focal length is positive (New Cartesian sign convention).",
    );
    expect(rayProblems({ objectDistance: 30, imageDistance: null, showImage: false })).not.toEqual([]);
  });

  it("knows a convex mirror and a concave lens never form a real image", () => {
    expect(rayProblems({ element: "convex-mirror", focalLength: 15, objectDistance: -30, imageDistance: -10 })).toContain(
      "A convex mirror only forms a virtual image, behind it: the image distance is positive.",
    );
    expect(rayProblems({ element: "concave-lens", focalLength: -15, objectDistance: -30, imageDistance: 10 })).toContain(
      "A concave lens only forms a virtual image, on the object's side: the image distance is negative.",
    );
  });

  it("checks a focal length or object distance worked out from the other two values", () => {
    // f from u = -10 and v = +5 would be +10: no concave mirror does that.
    expect(rayProblems({ focalLength: null, objectDistance: -10, imageDistance: 5 })).toContain(
      "These distances would need a focal length of 10 cm, which a concave mirror can't have.",
    );
    // u from f = 10 and v = +5 would be +10: the object would be behind the lens.
    expect(rayProblems({ element: "convex-lens", focalLength: 10, objectDistance: null, imageDistance: 5 })).toContain(
      "These distances would put the object behind the convex lens.",
    );
  });

  it("puts the image at infinity when the object is at F, and then has no image distance", () => {
    expect(rayProblems({ objectDistance: -15, imageDistance: null })).toEqual([]);
    expect(rayProblems({ objectDistance: -15, imageDistance: -200 })).toContain(
      "With the object at F the image is at infinity: give no image distance.",
    );
  });

  it("shows the image when the Question gives its distance, even if showImage is false", () => {
    expect(rayProblems({ showImage: false })).toEqual([]);
    expect(showsImage({ ...atC, showImage: false })).toBe(true);
    expect(showsImage({ ...atC, showImage: false, imageDistance: null })).toBe(false);
  });

  it("keeps the object between a fifth of the focal length and 6 focal lengths away, so the drawing stays readable", () => {
    expect(rayProblems({ objectDistance: -100, imageDistance: null, showImage: false })).toContain(
      "The object must be between 0.2 and 6 focal lengths from the mirror or lens, so the drawing stays readable.",
    );
    expect(rayProblems({ objectDistance: -2, imageDistance: null, showImage: false })).not.toEqual([]);
    expect(rayProblems({ objectDistance: -3, imageDistance: null, showImage: false })).toEqual([]);
  });
});

describe("solveRay", () => {
  it("works out the missing distance and the magnification", () => {
    expect(solveRay({ ...atC, imageDistance: null })).toEqual({ f: -15, u: -30, v: -30, m: -1, real: true });
    // A convex lens with the object between F and O: virtual, upright, magnified.
    expect(solveRay({ ...atC, element: "convex-lens", focalLength: 10, objectDistance: -5, imageDistance: null })).toEqual({
      f: 10, u: -5, v: -10, m: 2, real: false,
    });
    expect(solveRay({ ...atC, objectDistance: -15, imageDistance: null })).toEqual({ f: -15, u: -15, v: null, m: null, real: null });
  });
});

describe("DIAGRAM_CHAPTERS", () => {
  it("names only Chapters that are in their Subject's chapter list", () => {
    for (const bySubject of Object.values(DIAGRAM_CHAPTERS)) {
      for (const [subjectId, chapters] of Object.entries(bySubject)) {
        for (const chapter of chapters) expect(chaptersFor(subjectId), `${subjectId}: ${chapter}`).toContain(chapter);
      }
    }
  });

  it("offers ray diagrams for the light Chapters of Class 10 Science and Class 12 Physics, but not the Human Eye", () => {
    expect(diagramKindsFor("10-science", ["Ch 9: Light – Reflection and Refraction"])).toEqual(["ray"]);
    expect(diagramKindsFor("12-phy", ["Ch 9: Ray Optics and Optical Instruments"])).toEqual(["ray"]);
    expect(diagramKindsFor("10-science", ["Ch 10: The Human Eye and the Colourful World"])).toEqual([]);
    expect(diagramKindsFor("10-science", [])).toEqual([]);
  });
});

describe("a Question with a Diagram", () => {
  const short = {
    id: "ai-1",
    format: "short",
    marks: 3,
    section: "Section C",
    topic: "Resistors in series and parallel",
    chapter: "Ch 11: Electricity",
    question: "Find the current through the ammeter in the circuit shown.",
    modelAnswer: "R₂ ∥ R₃ ... I = 1.5 A",
    valuePoints: ["Equivalent resistance", "I = V / R"],
  };

  it("may carry a Diagram Spec, and needs none", () => {
    expect(Question.safeParse({ ...short, diagram: mixed }).success).toBe(true);
    expect(Question.safeParse(short).success).toBe(true);
    expect(Question.safeParse({ ...short, chapter: "Ch 9: Light – Reflection and Refraction", diagram: atC }).success).toBe(true);
  });
});
