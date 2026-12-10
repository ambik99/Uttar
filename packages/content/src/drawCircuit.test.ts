// @vitest-environment jsdom
// Drawing a circuit Diagram Spec (CONTEXT.md: Diagram): what a Student sees.

import { describe, expect, it } from "vitest";
import { describeCircuit, drawCircuit } from "./drawCircuit.ts";
import type { CircuitSpec } from "./diagrams.ts";
import { sanitizeSvg } from "./sanitizeSvg.ts";

const mixed: CircuitSpec = {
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

const bare: CircuitSpec = {
  kind: "circuit",
  batteryVolts: null,
  resistors: [{ name: "R1", ohms: 10 }],
  blocks: [{ branches: [["R1"]] }],
  ammeter: false,
  voltmeterAcross: null,
  key: false,
};

function drawn(spec: CircuitSpec) {
  const svg = new DOMParser().parseFromString(drawCircuit(spec), "image/svg+xml").documentElement;
  const texts = [...svg.querySelectorAll("text")];
  const text = (content: string) => {
    const found = texts.find((t) => t.textContent === content);
    if (!found) throw new Error(`No text "${content}" in the drawing: ${texts.map((t) => t.textContent).join(", ")}`);
    return { x: Number(found.getAttribute("x")), y: Number(found.getAttribute("y")) };
  };
  return { svg, texts: texts.map((t) => t.textContent), text };
}

describe("drawCircuit", () => {
  it("labels every resistor with its name and value, an unknown value as ?, and the battery with its voltage", () => {
    const { texts } = drawn(mixed);
    expect(texts).toEqual(expect.arrayContaining(["R₁", "4 Ω", "R₂", "6 Ω", "R₃", "?", "12 V"]));
  });

  it("draws resistors in series in a row and parallel resistors one above the other", () => {
    const { text } = drawn(mixed);
    expect(text("R₁").x).toBeLessThan(text("R₂").x);
    expect(text("R₂").x).toBe(text("R₃").x);
    expect(text("R₂").y).toBeLessThan(text("R₃").y);
  });

  it("draws the ammeter, voltmeter and plug key only when the circuit has them", () => {
    expect(drawn(mixed).texts).toEqual(expect.arrayContaining(["A", "V", "K"]));
    const { texts } = drawn(bare);
    expect(texts).not.toContain("A");
    expect(texts).not.toContain("V");
    expect(texts).not.toContain("K");
    expect(texts).toContain("10 Ω");
  });

  it("puts the voltmeter over the resistor it is across", () => {
    const { text } = drawn(mixed);
    expect(Math.abs(text("V").x - text("R₁").x)).toBeLessThan(1);
    expect(text("V").y).toBeLessThan(text("R₁").y);
  });

  const threeWays: CircuitSpec = {
    ...bare,
    resistors: [
      { name: "R1", ohms: 5 },
      { name: "R2", ohms: 10 },
      { name: "R3", ohms: 30 },
      { name: "R4", ohms: 2 },
    ],
    blocks: [{ branches: [["R1"], ["R2", "R4"], ["R3"]] }],
    voltmeterAcross: "R2",
  };

  it("draws resistors in series inside a parallel branch in a row on that branch", () => {
    const { text } = drawn(threeWays);
    expect(text("R₂").y).toBe(text("R₄").y);
    expect(text("R₂").x).toBeLessThan(text("R₄").x);
    expect(text("R₁").y).toBeLessThan(text("R₂").y);
    expect(text("R₂").y).toBeLessThan(text("R₃").y);
  });

  it("puts a voltmeter across a lower branch below it, clear of the next branch", () => {
    const { text } = drawn(threeWays);
    expect(text("V").y).toBeGreaterThan(text("2 Ω").y);
    expect(text("V").y).toBeLessThan(text("R₃").y - 20);
  });

  it("ends each parallel block's wires at its own last branch", () => {
    // Three branches, then one resistor, then two branches: the last block's
    // wires must not reach down to the first block's third branch.
    const spec: CircuitSpec = {
      ...bare,
      resistors: ["R1", "R2", "R3", "R4", "R5", "R6"].map((name) => ({ name, ohms: 1 })),
      blocks: [{ branches: [["R1"], ["R2"], ["R3"]] }, { branches: [["R4"]] }, { branches: [["R5"], ["R6"]] }],
    };
    const { svg, text } = drawn(spec);
    const path = svg.querySelector("path")!.getAttribute("d")!;
    const r5 = text("R₅").x; // the last block's left wire is just left of R₅ (its right wire is also the circuit's own right side)
    const verticals = [...path.matchAll(/M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)/g)]
      .map(([, x1, y1, x2, y2]) => [Number(x1), Number(y1), Number(x2), Number(y2)] as const)
      .filter(([x1, , x2]) => x1 === x2 && x1 > r5 - 60 && x1 < r5);
    const lowestR6 = text("R₆").y + 14; // the branch wire is 14 below its label
    for (const [, y1, , y2] of verticals) expect(Math.max(y1, y2)).toBeLessThanOrEqual(lowestR6);
  });

  it("keeps every label inside the picture", () => {
    for (const spec of [mixed, bare]) {
      const { svg, text, texts } = drawn(spec);
      const [, , width, height] = svg.getAttribute("viewBox")!.split(" ").map(Number);
      for (const label of texts) {
        const { x, y } = text(label!);
        expect(x, label!).toBeGreaterThan(0);
        expect(x, label!).toBeLessThan(width!);
        expect(y, label!).toBeGreaterThan(0);
        expect(y, label!).toBeLessThan(height!);
      }
    }
  });

  it("follows the page's text colour, with no background, and survives sanitising", () => {
    const markup = drawCircuit(mixed);
    expect(markup).toContain("currentColor");
    expect(markup).not.toMatch(/#fff|white|<rect[^>]*fill="(?!none)/i);
    expect(sanitizeSvg(markup)).toMatch(/^<svg/);
  });
});

describe("describeCircuit", () => {
  it("says what the drawing shows, for screen readers", () => {
    expect(describeCircuit(mixed)).toBe(
      "Circuit diagram: a 12 V battery, a plug key and an ammeter in series with R₁ (4 Ω), then R₂ (6 Ω) and R₃ (unknown) in parallel; a voltmeter across R₁.",
    );
    expect(describeCircuit(bare)).toBe("Circuit diagram: a battery (unknown voltage) in series with R₁ (10 Ω).");
  });
});
