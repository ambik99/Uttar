// The geometry Diagram Specs (CONTEXT.md: Diagram Spec): their values, labels and consistency checks.

import { describe, expect, it } from "vitest";
import { HeightsSpec, Measure, TangentsSpec, TriangleSpec, formatLength, measureLabel, solveHeights, solveTangents, solveTriangle } from "./geometry.ts";

describe("Measure", () => {
  const ok = (value: object) => Measure.safeParse(value).success;

  it("shows a value, ?, nothing, or the short expression the Question uses", () => {
    expect(ok({ value: 12, show: "value" })).toBe(true);
    expect(ok({ value: 12, show: "?" })).toBe(true);
    expect(ok({ value: null, show: "none" })).toBe(true);
    for (const show of ["x", "h", "θ", "2x", "x + 2", "3x − 1"]) expect(ok({ value: 4, show }), show).toBe(true);
  });

  it("takes nothing that could be markup or a sentence", () => {
    for (const show of ["<b>", "x+2+y", "the height", "xy", "100x"]) expect(ok({ value: 4, show }), show).toBe(false);
    expect(ok({ value: null, show: "value" })).toBe(false);
    expect(ok({ value: -3, show: "value" })).toBe(false);
  });
});

describe("formatLength", () => {
  it("writes whole numbers and one decimal as they are, and surds as they're written in class", () => {
    expect(formatLength(12)).toBe("12");
    expect(formatLength(4.5)).toBe("4.5");
    expect(formatLength(17.32)).toBe("10√3");
    expect(formatLength(10 * Math.sqrt(2))).toBe("10√2");
    expect(formatLength(Math.sqrt(3))).toBe("√3");
    expect(formatLength(3.14159)).toBe("3.14");
  });

  it("labels a measure with its unit, or ? or the Question's expression without one", () => {
    expect(measureLabel({ value: 17.32, show: "value" }, "m")).toBe("10√3 m");
    expect(measureLabel({ value: 17.32, show: "?" }, "m")).toBe("?");
    expect(measureLabel({ value: 17.32, show: "h" }, "m")).toBe("h");
    expect(measureLabel({ value: 30, show: "value" }, "°")).toBe("30°");
    expect(measureLabel({ value: 17.32, show: "none" }, "m")).toBe("");
    // An angle is never a surd: 45.24° is not 26√3°.
    expect(measureLabel({ value: 45.24, show: "value" }, "°")).toBe("45.24°");
    expect(measureLabel({ value: 51.96, show: "value" }, "°")).toBe("51.96°");
  });
});

/** A 10√3 m tower seen at 60° from C, 10 m from its foot, and at 30° from D, 20 m further out. */
const twoPoints: HeightsSpec = {
  kind: "heights",
  object: "tower",
  unit: "m",
  top: "A",
  foot: "B",
  height: { value: 17.32, show: "h" },
  points: [
    { name: "C", side: "left", angle: { value: 60, show: "value" }, distance: { value: 10, show: "value" }, from: "ground" },
    { name: "D", side: "left", angle: { value: 30, show: "value" }, distance: { value: 20, show: "value" }, from: "ground" },
  ],
};

const heightsProblems = (changes: object) =>
  HeightsSpec.safeParse({ ...twoPoints, ...changes }).error?.issues.map((i) => i.message) ?? [];

describe("HeightsSpec", () => {
  it("accepts one or two observation points, on one side or both, with angles of elevation or depression", () => {
    expect(heightsProblems({})).toEqual([]);
    expect(heightsProblems({ points: [twoPoints.points[0]] })).toEqual([]);
    expect(heightsProblems({ points: [twoPoints.points[0], { ...twoPoints.points[1], side: "right", distance: { value: 30, show: "value" } }] })).toEqual([]);
    expect(heightsProblems({ points: [{ ...twoPoints.points[0], from: "top" }] })).toEqual([]);
  });

  it("takes unknown values, worked out from the others", () => {
    expect(heightsProblems({ height: { value: null, show: "?" } })).toEqual([]);
    const known = solveHeights({ ...twoPoints, height: { value: null, show: "?" } });
    expect(known).toMatchObject({ height: expect.closeTo(17.32, 1) });
    const scaleOnly = solveHeights({ ...twoPoints, height: { value: null, show: "?" }, points: [{ ...twoPoints.points[0]!, distance: { value: null, show: "x" } }] });
    expect(typeof scaleOnly).toBe("object");
  });

  it("rejects numbers that can't all be true together", () => {
    expect(heightsProblems({ height: { value: 10, show: "value" } })).toContain(
      "These heights, distances and angles can't all be true together.",
    );
    expect(heightsProblems({ points: [twoPoints.points[0], { ...twoPoints.points[1], distance: { value: 5, show: "value" } }] })).toContain(
      "These heights, distances and angles can't all be true together.",
    );
  });

  it("only takes angles of 30°, 45° and 60°", () => {
    expect(heightsProblems({ points: [{ ...twoPoints.points[0], angle: { value: 50, show: "value" } }] })).not.toEqual([]);
  });

  it("knows the farther point on one side sees the top at a smaller angle", () => {
    const swapped = [twoPoints.points[0], { ...twoPoints.points[1], angle: { value: 60, show: "value" } }];
    expect(heightsProblems({ points: swapped })).toContain("The farther point on a side sees the top at a smaller angle.");
  });

  it("gives every point its own name", () => {
    expect(heightsProblems({ points: [{ ...twoPoints.points[0], name: "A" }] })).toContain("Each point needs its own name.");
  });
});

const unknown = { value: null, show: "none" } as const;
const given = (value: number) => ({ value, show: "value" }) as const;

/** Triangle ABC with AB = 6, BC = 8 and a right angle at B, so CA = 10; DE ∥ BC with AD = 3, DB = 3. */
const rightTriangle: TriangleSpec = {
  kind: "triangle",
  unit: "cm",
  vertices: ["A", "B", "C"],
  sides: [given(6), given(8), { value: 10, show: "?" }],
  angles: [unknown, { value: 90, show: "none" }, unknown],
  parallel: null,
};
const bpt: TriangleSpec["parallel"] = { d: "D", e: "E", ad: given(3), db: given(3), ae: { value: 5, show: "x" }, ec: unknown, de: unknown };

const triangleProblems = (changes: object) =>
  TriangleSpec.safeParse({ ...rightTriangle, ...changes }).error?.issues.map((i) => i.message) ?? [];

describe("TriangleSpec", () => {
  it("accepts a triangle with its sides and angles known, unknown or named, and a line parallel to its base", () => {
    expect(triangleProblems({})).toEqual([]);
    expect(triangleProblems({ parallel: bpt })).toEqual([]);
    expect(triangleProblems({ sides: [unknown, unknown, unknown], angles: [unknown, unknown, unknown] })).toEqual([]);
  });

  it("works out the whole triangle from what is known, and picks the rest", () => {
    const solved = solveTriangle(rightTriangle);
    if (typeof solved === "string") throw new Error(solved);
    expect(solved.sides.map(Math.round)).toEqual([6, 8, 10]);
    expect(solved.angles.map(Math.round)).toEqual([53, 90, 37]);
    // Two angles and a side (ASA): 60° and 60° make the triangle equilateral.
    const asa = solveTriangle({ ...rightTriangle, sides: [given(5), unknown, unknown], angles: [given(60), given(60), unknown] });
    if (typeof asa === "string") throw new Error(asa);
    expect(asa.sides.map(Math.round)).toEqual([5, 5, 5]);
    // Nothing known still draws a triangle.
    expect(typeof solveTriangle({ ...rightTriangle, sides: [unknown, unknown, unknown], angles: [unknown, unknown, unknown] })).toBe("object");
    // The parallel line divides both sides in one ratio (the Basic Proportionality Theorem): AE = 5 makes AC = 10.
    const divided = solveTriangle({ ...rightTriangle, parallel: bpt });
    if (typeof divided === "string") throw new Error(divided);
    expect(divided.ratio).toBeCloseTo(0.5);
    // From the ratio alone, as in AD/DB = AE/EC: AD = 2, DB = 3, AE = 4 sets EC = 6.
    const fromRatio = solveTriangle({ ...rightTriangle, sides: [unknown, unknown, unknown], angles: [unknown, unknown, unknown], parallel: { ...bpt, ad: given(2), db: given(3), ae: given(4) } });
    if (typeof fromRatio === "string") throw new Error(fromRatio);
    expect(fromRatio.sides[2]).toBeCloseTo(10);
  });

  /** Seeded random triangles, each with a random choice of known sides, angles and parallel parts. */
  function* randomTriangles(decimals: number | null) {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const rad = (x: number) => (x * Math.PI) / 180;
    for (let n = 0; n < 400; n++) {
      const [A, B] = [20 + random() * 120, 10 + random() * 40];
      const C = 180 - A - B;
      if (C < 8) continue;
      const k = 6 + random() * 10;
      const sides = [k * Math.sin(rad(C)), k * Math.sin(rad(A)), k * Math.sin(rad(B))];
      const t = 0.25 + random() * 0.5;
      const round = (value: number) => (decimals === null ? value : Math.round(value * 10 ** decimals) / 10 ** decimals);
      const pick = (value: number) => (random() < 0.45 ? given(round(value)) : unknown);
      yield {
        sides: sides.map(pick) as never,
        angles: [A, B, C].map(pick) as never,
        parallel: { d: "D", e: "E", ad: pick(t * sides[0]!), db: pick((1 - t) * sides[0]!), ae: pick(t * sides[2]!), ec: pick((1 - t) * sides[2]!), de: pick(t * sides[1]!) },
      };
    }
  }

  it("accepts any real triangle, whichever of its values are known", () => {
    for (const spec of randomTriangles(null)) expect(solveTriangle(spec), JSON.stringify(spec)).not.toBeTypeOf("string");
  });

  it("accepts nearly every real triangle with the model's two decimals", () => {
    // Rounding can tip a thin triangle past the 2% tolerance; such a figure is only left off the Question.
    const all = [...randomTriangles(2)];
    const accepted = all.filter((spec) => typeof solveTriangle(spec) !== "string").length;
    expect(accepted / all.length).toBeGreaterThan(0.95);
  });

  it("rejects sides that break the triangle inequality and angles that don't add up to 180°", () => {
    expect(triangleProblems({ sides: [given(2), given(3), given(6)], angles: [unknown, unknown, unknown] })).toContain(
      "Each side must be shorter than the other two together.",
    );
    expect(triangleProblems({ angles: [given(100), given(90), unknown] })).toContain("The angles must add up to 180°.");
    expect(triangleProblems({ angles: [given(50), given(60), given(80)] })).toContain("The angles must add up to 180°.");
  });

  it("rejects numbers that can't all be true together", () => {
    // AB = 6, BC = 8 and a right angle at B make CA 10, not 12.
    expect(triangleProblems({ sides: [given(6), given(8), given(12)] })).toContain("These sides and angles can't all be true together.");
    // AD/DB = 1 but AE/EC = 2.
    expect(triangleProblems({ parallel: { ...bpt, ae: given(4), ec: given(2) } })).toContain("These sides and angles can't all be true together.");
  });

  it("gives every point its own name", () => {
    expect(triangleProblems({ vertices: ["A", "B", "B"] })).toContain("Each point needs its own name.");
    expect(triangleProblems({ parallel: { ...bpt, d: "A" } })).toContain("Each point needs its own name.");
  });
});

/** A circle with centre O and radius 5, tangents from P, 13 from O, touching at A and B: each 12 long. */
const twoTangents: TangentsSpec = {
  kind: "tangents",
  unit: "cm",
  centre: "O",
  point: "P",
  touches: ["A", "B"],
  radius: given(5),
  distance: given(13),
  length: { value: 12, show: "?" },
  angleAtPoint: unknown,
  angleAtCentre: unknown,
};

const tangentProblems = (changes: object) =>
  TangentsSpec.safeParse({ ...twoTangents, ...changes }).error?.issues.map((i) => i.message) ?? [];

describe("TangentsSpec", () => {
  it("accepts one or two tangents from a point outside the circle", () => {
    expect(tangentProblems({})).toEqual([]);
    expect(tangentProblems({ touches: ["Q"] })).toEqual([]);
    expect(tangentProblems({ radius: unknown, length: unknown, angleAtPoint: given(60) })).toEqual([]);
  });

  it("works out the radius, OP, the tangents' length and the angles from what is known", () => {
    const solved = solveTangents({ ...twoTangents, length: unknown, angleAtCentre: given(180 - 2 * (Math.asin(5 / 13) * 180) / Math.PI) });
    if (typeof solved === "string") throw new Error(solved);
    expect(solved.length).toBeCloseTo(12);
    // ∠APB = 60° makes OP twice the radius.
    const angle = solveTangents({ ...twoTangents, distance: unknown, length: unknown, angleAtPoint: given(60) });
    if (typeof angle === "string") throw new Error(angle);
    expect(angle.distance).toBeCloseTo(10);
    expect(angle.angleAtCentre).toBeCloseTo(120);
    expect(typeof solveTangents({ ...twoTangents, radius: unknown, distance: unknown, length: unknown })).toBe("object");
  });

  it("accepts any real pair of tangents, whichever of its values are known", () => {
    let seed = 11;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let n = 0; n < 300; n++) {
      const half = 5 + random() * 80;
      const r = 1 + random() * 15;
      const d = r / Math.sin((half * Math.PI) / 180);
      const pick = (value: number) => (random() < 0.45 ? given(value) : unknown);
      const spec = { radius: pick(r), distance: pick(d), length: pick(Math.sqrt(d * d - r * r)), angleAtPoint: pick(2 * half), angleAtCentre: pick(180 - 2 * half) };
      expect(solveTangents(spec), JSON.stringify(spec)).not.toBeTypeOf("string");
    }
  });

  it("rejects a tangent length, radius and OP that don't fit Pythagoras, and a point inside the circle", () => {
    expect(tangentProblems({ length: given(10) })).toContain("The radius, OP and the tangent's length must fit Pythagoras: OP² = r² + PT².");
    expect(tangentProblems({ distance: given(4), length: unknown })).toContain("P must be outside the circle.");
    expect(tangentProblems({ angleAtPoint: given(70), angleAtCentre: given(120) })).toContain("These lengths and angles can't all be true together.");
  });

  it("gives angles only to two tangents, and every point its own name", () => {
    expect(tangentProblems({ touches: ["Q"], angleAtPoint: given(60) })).toContain("Only two tangents make the angles at P and O.");
    expect(tangentProblems({ touches: ["A", "O"] })).toContain("Each point needs its own name.");
  });
});
