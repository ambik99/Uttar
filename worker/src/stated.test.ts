// What a Question states, and the labels a Diagram may show (docs/adr/0005).

import { describe, expect, it } from "vitest";
import { labelsStated, statedValues } from "./stated.ts";

describe("statedValues", () => {
  it("finds lengths and angles apart, with surds worked out", () => {
    const stated = statedValues("A tower 10√3 m high casts a 30 m shadow when the sun is at 30°. Find x.");
    expect(stated.angles).toEqual([30]);
    expect(stated.lengths).toHaveLength(2);
    expect(stated.lengths[0]).toBeCloseTo(17.32, 2);
    expect(stated.lengths[1]).toBe(30);
    expect(statedValues("at an angle of 45 degrees, √2 m away").angles).toEqual([45]);
    expect(statedValues("√2 m away").lengths[0]).toBeCloseTo(1.414, 3);
  });

  it("ignores a hint such as (use √3 = 1.73)", () => {
    expect(statedValues("Find the height. (Use √3 = 1.73)").lengths).toEqual([]);
    expect(statedValues("Find the height, taking √3 = 1.732.").lengths).toEqual([]);
  });
});

describe("labelsStated", () => {
  const length = (value: number | null, show = "value") => ({ value, show });
  const angle = (value: number, show = "value") => ({ value, show, angle: true });

  it("keeps a number the Question states and hides one it doesn't, as ?", () => {
    expect(labelsStated("A pole 6 m high. Find its shadow.", [length(6), length(10.39)])).toEqual(["value", "?"]);
  });

  it("leaves ?, none and the Question's own expressions as they are", () => {
    expect(labelsStated("Find x.", [length(4, "x"), length(4, "?"), length(4, "none")])).toEqual(["x", "?", "none"]);
  });

  it("lets a number stated once vouch for one value only", () => {
    // At 45°, the height and the distance are equal: "10 m" once can't label both.
    expect(labelsStated("A point 10 m from the foot sees the top at 45°.", [length(10), length(10), angle(45)])).toEqual(["?", "?", "value"]);
    expect(labelsStated("A 10 m tower, 10 m away, at 45°.", [length(10), length(10), angle(45)])).toEqual(["value", "value", "value"]);
  });

  it("keeps angles and lengths apart: 30° doesn't state 30 m", () => {
    expect(labelsStated("The angle of elevation is 30°.", [length(30), angle(30)])).toEqual(["?", "value"]);
  });

  it("matches a value written as a surd, and an alternative such as a lens's power", () => {
    expect(labelsStated("A tower 10√3 m high.", [length(17.32)])).toEqual(["value"]);
    expect(labelsStated("A lens of power -4 D.", [{ value: 25, show: "value", alternatives: [4] }])).toEqual(["value"]);
  });

  it("marks an unstated right angle with no number, since the drawing shows it with a square", () => {
    expect(labelsStated("A triangle right-angled at B.", [angle(90)])).toEqual(["none"]);
  });
});
