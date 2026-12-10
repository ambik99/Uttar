// @vitest-environment jsdom
// Drawing a circle-and-tangents Diagram Spec (CONTEXT.md: Diagram): what a Student sees.

import { describe, expect, it } from "vitest";
import { describeTangents, drawTangents } from "./drawTangents.ts";
import type { TangentsSpec } from "./geometry.ts";
import { sanitizeSvg } from "./sanitizeSvg.ts";
import { drawn, expectTidyLabels } from "./testing/drawn.ts";

const none = { value: null, show: "none" } as const;
const given = (value: number) => ({ value, show: "value" }) as const;

/** Tangents PA and PB from P, 13 cm from the centre O of a circle of radius 5 cm: each is 12 cm long, to find. */
const two: TangentsSpec = {
  kind: "tangents",
  unit: "cm",
  centre: "O",
  point: "P",
  touches: ["A", "B"],
  radius: given(5),
  distance: given(13),
  length: { value: 12, show: "?" },
  angleAtPoint: none,
  angleAtCentre: none,
};

describe("drawTangents", () => {
  it("names the centre, the point and where the tangents touch, and labels the lengths it shows", () => {
    const { texts } = drawn(drawTangents(two));
    expect(texts).toEqual(expect.arrayContaining(["O", "P", "A", "B", "5 cm", "13 cm", "?"]));
  });

  it("draws to scale: OP is 13/5 of the radius", () => {
    const { svg, text } = drawn(drawTangents(two));
    const circle = svg.querySelector('[data-part="circle"]')!;
    const [cx, r] = [Number(circle.getAttribute("cx")), Number(circle.getAttribute("r"))];
    const p = svg.querySelector('[data-part="point"]')!;
    expect((Number(p.getAttribute("cx")) - cx) / r).toBeCloseTo(13 / 5, 1);
    expect(text("A").y).toBeLessThan(text("B").y);
  });

  it("draws each tangent and its radius, with the right angle where they meet", () => {
    const { parts } = drawn(drawTangents(two));
    expect(parts("tangent")).toHaveLength(2);
    expect(parts("radius")).toHaveLength(2);
    expect(parts("right-angle")).toHaveLength(2);
    const one = drawn(drawTangents({ ...two, touches: ["Q"] }));
    expect(one.parts("tangent")).toHaveLength(1);
    expect(one.parts("right-angle")).toHaveLength(1);
    expect(one.texts).toContain("Q");
  });

  it("marks the angles at P and O with arcs and their labels", () => {
    const spec: TangentsSpec = { ...two, radius: given(5), distance: none, length: none, angleAtPoint: given(60), angleAtCentre: { value: 120, show: "θ" } };
    const { texts, parts } = drawn(drawTangents(spec));
    expect(texts).toEqual(expect.arrayContaining(["60°", "θ"]));
    expect(parts("angle")).toHaveLength(2);
  });

  it("keeps every label inside the drawing and clear of the others", () => {
    expectTidyLabels(drawTangents(two));
    expectTidyLabels(drawTangents({ ...two, touches: ["T"] }));
    // P far away, and P close to the circle.
    expectTidyLabels(drawTangents({ ...two, radius: given(2), distance: given(20), length: none }));
    expectTidyLabels(drawTangents({ ...two, radius: given(10), distance: given(10.5), length: none }));
    // Everything labelled.
    expectTidyLabels(drawTangents({ ...two, length: given(12), angleAtPoint: given(45.24), angleAtCentre: given(134.76) }));
  });

  it("keeps a sensible shape when P is far from a small circle", () => {
    const { width, height } = drawn(drawTangents({ ...two, radius: given(2), distance: given(20), length: none }));
    expect(width / height).toBeLessThan(5);
  });

  it("draws in currentColor and survives the app's sanitizer", () => {
    const markup = drawTangents(two);
    expect(markup).toContain('stroke="currentColor"');
    expect(drawn(sanitizeSvg(markup)).texts).toEqual(drawn(markup).texts);
  });

  it("describes what it shows, for screen readers", () => {
    expect(describeTangents(two)).toBe(
      "A circle with centre O and radius 5 cm, and tangents PA and PB to it from P, where OP = 13 cm. Each tangent's length is unknown.",
    );
    expect(describeTangents({ ...two, touches: ["Q"], distance: none, length: given(12) })).toBe(
      "A circle with centre O and radius 5 cm, and a tangent PQ to it from P. The tangent's length is 12 cm.",
    );
    expect(describeTangents({ ...two, radius: none, distance: none, length: none, angleAtPoint: given(60), angleAtCentre: { value: 120, show: "?" } })).toBe(
      "A circle with centre O, and tangents PA and PB to it from P. Angle APB = 60° and angle AOB is unknown.",
    );
  });
});
