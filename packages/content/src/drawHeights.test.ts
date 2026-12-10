// @vitest-environment jsdom
// Drawing a heights-and-distances Diagram Spec (CONTEXT.md: Diagram): what a Student sees.

import { describe, expect, it } from "vitest";
import { describeHeights, drawHeights } from "./drawHeights.ts";
import type { HeightsSpec } from "./geometry.ts";
import { sanitizeSvg } from "./sanitizeSvg.ts";
import { drawn, expectTidyLabels } from "./testing/drawn.ts";

/** A tower AB, h tall, seen at 60° from C, 10 m from its foot, and at 30° from D, 20 m further out. */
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
const C = twoPoints.points[0]!;
const D = twoPoints.points[1]!;

describe("drawHeights", () => {
  it("names the top, foot and points, and labels the height, distances and angles", () => {
    const { texts } = drawn(drawHeights(twoPoints));
    expect(texts).toEqual(expect.arrayContaining(["A", "B", "C", "D", "h", "10 m", "20 m", "60°", "30°"]));
  });

  it("draws the points along the ground, the nearer one nearer the foot, and the tower upright", () => {
    const { text } = drawn(drawHeights(twoPoints));
    expect(text("D").x).toBeLessThan(text("C").x);
    expect(text("C").x).toBeLessThan(text("B").x);
    expect(text("A").y).toBeLessThan(text("B").y);
    // To scale: C is 10 m from the foot and D 30 m, so D is three times as far.
    expect((text("B").x - text("D").x) / (text("B").x - text("C").x)).toBeCloseTo(3, 0);
  });

  it("marks the right angle at the foot and a line of sight from each point", () => {
    const { parts } = drawn(drawHeights(twoPoints));
    expect(parts("right-angle")).toHaveLength(1);
    expect(parts("sight")).toHaveLength(2);
  });

  it("shows unknowns as ? or the Question's letter, and leaves out what isn't marked", () => {
    const spec: HeightsSpec = { ...twoPoints, height: { value: 17.32, show: "?" }, points: [{ ...C, distance: { value: 10, show: "x" } }, { ...D, distance: { value: 20, show: "none" } }] };
    const { texts } = drawn(drawHeights(spec));
    expect(texts).toEqual(expect.arrayContaining(["?", "x"]));
    expect(texts).not.toContain("20 m");
  });

  it("marks an angle of depression at the top, from a dashed horizontal line", () => {
    const spec: HeightsSpec = { ...twoPoints, points: [{ ...C, from: "top" }] };
    const { parts, text } = drawn(drawHeights(spec));
    const horizontal = parts("horizontal");
    expect(horizontal).toHaveLength(1);
    expect(horizontal[0]!.hasAttribute("stroke-dasharray")).toBe(true);
    expect(text("60°").y).toBeLessThan(text("B").y - 40);
  });

  it("puts points on both sides of the tower", () => {
    const spec: HeightsSpec = { ...twoPoints, points: [C, { ...D, side: "right", distance: { value: 30, show: "value" } }] };
    const { text } = drawn(drawHeights(spec));
    expect(text("C").x).toBeLessThan(text("B").x);
    expect(text("D").x).toBeGreaterThan(text("B").x);
  });

  const cases: [string, HeightsSpec][] = [
    ["two points", twoPoints],
    ["a tall tower close by", { ...twoPoints, height: { value: 86.6, show: "value" }, points: [{ ...C, distance: { value: 50, show: "value" } }] }],
    ["a low tower far away", { ...twoPoints, height: { value: 5, show: "value" }, points: [{ ...C, angle: { value: 30, show: "value" }, distance: { value: 8.66, show: "value" } }] }],
    ["both sides", { ...twoPoints, points: [C, { ...D, side: "right", distance: { value: 30, show: "value" } }] }],
    ["depression", { ...twoPoints, points: [{ ...C, from: "top" }, { ...D, from: "top" }] }],
    ["45°", { ...twoPoints, height: { value: 10, show: "value" }, points: [{ ...C, angle: { value: 45, show: "value" } }] }],
    ["nothing known", { ...twoPoints, height: { value: null, show: "h" }, points: [{ ...C, distance: { value: null, show: "x" } }] }],
  ];

  it.each(cases)("keeps every label inside the picture and clear of the others: %s", (_, spec) => {
    expectTidyLabels(drawHeights(spec));
  });

  it("keeps a tall tower and a wide view in proportion with the screen", () => {
    for (const [, spec] of cases) {
      const { width, height } = drawn(drawHeights(spec));
      expect(width / height).toBeGreaterThan(0.9);
      expect(width / height).toBeLessThan(4);
    }
  });

  it("follows the page's text colour and survives sanitising", () => {
    const markup = drawHeights(twoPoints);
    expect(markup).toContain("currentColor");
    expect(sanitizeSvg(markup)).toMatch(/^<svg/);
  });
});

describe("describeHeights", () => {
  it("says what the drawing shows, for screen readers, with only the labels shown", () => {
    expect(describeHeights(twoPoints)).toBe(
      "Heights and distances: a tower AB of height h on level ground. From C, 10 m from its foot B, the angle of elevation of its top A is 60°. From D, 20 m beyond C, it is 30°.",
    );
    expect(describeHeights({ ...twoPoints, height: { value: 10, show: "value" }, points: [{ ...C, from: "top", distance: { value: 5.77, show: "?" } }] })).toBe(
      "Heights and distances: a tower AB of height 10 m on level ground. From its top A, the angle of depression of C, an unknown distance from its foot B, is 60°.",
    );
  });
});
