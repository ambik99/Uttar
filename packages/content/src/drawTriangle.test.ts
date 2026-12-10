// @vitest-environment jsdom
// Drawing a triangle Diagram Spec (CONTEXT.md: Diagram): what a Student sees.

import { describe, expect, it } from "vitest";
import { describeTriangle, drawTriangle } from "./drawTriangle.ts";
import type { TriangleSpec } from "./geometry.ts";
import { sanitizeSvg } from "./sanitizeSvg.ts";
import { drawn, expectTidyLabels } from "./testing/drawn.ts";

const none = { value: null, show: "none" } as const;
const given = (value: number) => ({ value, show: "value" }) as const;

/** Triangle ABC with AB = 6 cm, BC = 8 cm, a right angle at B, and CA to find. */
const right: TriangleSpec = {
  kind: "triangle",
  unit: "cm",
  vertices: ["A", "B", "C"],
  sides: [given(6), given(8), { value: 10, show: "?" }],
  angles: [none, { value: 90, show: "none" }, none],
  parallel: null,
};

/** The Basic Proportionality Theorem: DE ∥ QR in triangle PQR, PD = x, DQ = x − 2, PE = x + 2, ER = x − 1 (x = 4), and ∠P = 50°, so QR = 6.9. */
const bpt: TriangleSpec = {
  kind: "triangle",
  unit: "cm",
  vertices: ["P", "Q", "R"],
  sides: [none, given(6.9), none],
  angles: [given(50), none, none],
  parallel: {
    d: "D",
    e: "E",
    ad: { value: 4, show: "x" },
    db: { value: 2, show: "x − 2" },
    ae: { value: 6, show: "x + 2" },
    ec: { value: 3, show: "x − 1" },
    de: none,
  },
};

/** The corners of the drawn triangle, from its path. */
function corners(markup: string) {
  const [path] = drawn(markup).parts("triangle");
  const numbers = path!.getAttribute("d")!.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
  return [0, 1, 2].map((i) => ({ x: numbers[2 * i]!, y: numbers[2 * i + 1]! }));
}
const length = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe("drawTriangle", () => {
  it("names the vertices and labels the sides it shows", () => {
    const { texts } = drawn(drawTriangle(right));
    expect(texts).toEqual(expect.arrayContaining(["A", "B", "C", "6 cm", "8 cm", "?"]));
  });

  it("draws to scale, with the base along the bottom", () => {
    const markup = drawTriangle(right);
    const [a, b, c] = corners(markup);
    expect(length(b!, c!) / length(a!, b!)).toBeCloseTo(8 / 6, 1);
    expect(length(c!, a!) / length(a!, b!)).toBeCloseTo(10 / 6, 1);
    expect(b!.y).toBeCloseTo(c!.y);
    expect(a!.y).toBeLessThan(b!.y);
  });

  it("marks a right angle with its square, and other angles with an arc and their label", () => {
    expect(drawn(drawTriangle(right)).parts("right-angle")).toHaveLength(1);
    const angled = drawn(drawTriangle({ ...right, angles: [given(30), given(90), { value: 60, show: "θ" }], sides: [none, given(8), none] }));
    expect(angled.texts).toEqual(expect.arrayContaining(["30°", "θ"]));
    expect(angled.parts("angle")).toHaveLength(2);
    expect(angled.texts).not.toContain("90°");
  });

  it("marks a right angle only where the Diagram Spec has one, not where its picked shape happens to make one", () => {
    // From the trial: AB = 5 and CA = 10 with a picked 60° at A make 90° at B, which no one stated.
    const spec: TriangleSpec = { ...bpt, vertices: ["A", "B", "C"], sides: [none, none, none], angles: [none, none, none], parallel: { d: "D", e: "E", ad: given(2), db: given(3), ae: given(4), ec: { value: 6, show: "?" }, de: none } };
    expect(drawn(drawTriangle(spec)).parts("right-angle")).toHaveLength(0);
    expect(describeTriangle(spec)).not.toContain("right angle");
  });

  it("puts a narrow angle's label outside the triangle, beyond its vertex, where it has room", () => {
    const { text } = drawn(drawTriangle({ ...right, sides: [given(12), given(2), given(12)], angles: [given(9.56), none, none] }));
    expect(text("9.56°").y).toBeLessThan(text("A").y);
  });

  it("draws the parallel line with its marks, and labels its parts with the Question's expressions", () => {
    const { texts, parts } = drawn(drawTriangle(bpt));
    expect(parts("parallel")).toHaveLength(1);
    expect(parts("parallel-mark")).toHaveLength(2);
    expect(texts).toEqual(expect.arrayContaining(["P", "Q", "R", "D", "E", "x", "x − 2", "x + 2", "x − 1", "6.9 cm", "50°"]));
  });

  it("keeps every label inside the drawing and clear of the others", () => {
    expectTidyLabels(drawTriangle(right));
    expectTidyLabels(drawTriangle(bpt));
    // Long and thin, and tall and narrow.
    expectTidyLabels(drawTriangle({ ...right, sides: [given(9), given(16), given(8)], angles: [none, none, none] }));
    expectTidyLabels(drawTriangle({ ...right, sides: [given(12), given(2), given(12)], angles: [given(9.56), none, none] }));
    // Nothing known at all.
    expectTidyLabels(drawTriangle({ ...right, sides: [none, none, none], angles: [none, none, none] }));
    // Every angle labelled.
    expectTidyLabels(drawTriangle({ ...right, sides: [given(5), given(5), given(5)], angles: [given(60), given(60), given(60)] }));
  });

  it("keeps a sensible shape: a long thin triangle stays readable, a tall one fits", () => {
    for (const spec of [
      { ...right, sides: [given(9), given(16), given(8)], angles: [none, none, none] },
      { ...right, sides: [given(12), given(2), given(12)], angles: [given(9.56), none, none] },
    ] as TriangleSpec[]) {
      const { width, height } = drawn(drawTriangle(spec));
      expect(width / height).toBeGreaterThan(0.9);
      expect(width / height).toBeLessThan(5);
    }
  });

  it("draws in currentColor and survives the app's sanitizer", () => {
    const markup = drawTriangle(bpt);
    expect(markup).toContain('stroke="currentColor"');
    expect(drawn(sanitizeSvg(markup)).texts).toEqual(drawn(markup).texts);
  });

  it("describes what it shows, for screen readers", () => {
    expect(describeTriangle(right)).toBe("Triangle ABC with AB = 6 cm, BC = 8 cm and CA unknown, and a right angle at B.");
    expect(describeTriangle(bpt)).toBe(
      "Triangle PQR with QR = 6.9 cm and angle P = 50°. DE is parallel to QR, with D on PQ and E on PR: PD = x, DQ = x − 2, PE = x + 2 and ER = x − 1.",
    );
  });
});
