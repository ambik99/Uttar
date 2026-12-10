// The geometry Diagram Specs (CONTEXT.md: Diagram Spec): their values, labels and consistency checks.

import { describe, expect, it } from "vitest";
import { HeightsSpec, Measure, formatLength, measureLabel, solveHeights } from "./geometry.ts";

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
