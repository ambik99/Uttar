// What a Question states, and the labels a Diagram may show (docs/adr/0005).

import { describe, expect, it } from "vitest";
import { labelsStated, pointsNamed, statedValues } from "./stated.ts";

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
  it("keeps the Question's own names for unknowns, and nothing it doesn't use", () => {
    const named = (show: string) => ({ value: null, show });
    // From the trial: the figure called the distance x, but the Question never does.
    expect(labelsStated("Find the distance of C from the foot B.", [named("x"), named("h")])).toEqual(["?", "?"]);
    expect(labelsStated("If AD = x, DB = x-2, AE = x + 2 and EC = x − 1, find x.", [named("x"), named("x − 2"), named("x + 2"), named("x − 1")])).toEqual([
      "x", "x − 2", "x + 2", "x − 1",
    ]);
    // x is a word's letter only on its own: "exactly" doesn't name x, nor "2x" x.
    expect(labelsStated("Find exactly how far, if AD = 2x.", [named("x"), named("2x")])).toEqual(["?", "2x"]);
    expect(labelsStated("The sun's elevation is θ (theta).", [named("θ")])).toEqual(["θ"]);
    expect(labelsStated("Find the angle theta.", [named("θ")])).toEqual(["θ"]);
  });
  it("finds the points a Question names, as letters and segments, but not the article A", () => {
    expect([...pointsNamed("A tower AB stands at B. From C, 20 m from the foot, and point D on BC, find AD.")].sort()).toEqual(["A", "B", "C", "D"]);
    expect([...pointsNamed("A pole T casts a shadow; P is on the ground.")].sort()).toEqual(["P", "T"]);
    expect([...pointsNamed("A tower 10 m high. I see its top at 30°. Use CBSE values.")]).toEqual([]);
  });
  it("reads a surd however the model writes it: 50√3, 50 root 3, 50 root(3), 50 sqrt(3), 50\\sqrt{3}", () => {
    for (const text of ["A point 50√3 m away.", "A point 50 root 3m away.", "A point 50 root(3) m away.", "A point 50 sqrt(3) m away.", "A point 50 sqrt 3 m away.", "A point 50sqrt(3) m away.", "A point 50root3 m away.", "A point 50\\sqrt{3} m away."]) {
      expect(statedValues(text).lengths, text).toEqual([expect.closeTo(86.6, 1)]);
    }
    expect(statedValues("Its shadow is root 3 times its height.").lengths).toEqual([expect.closeTo(1.732, 2)]);
  });
});
