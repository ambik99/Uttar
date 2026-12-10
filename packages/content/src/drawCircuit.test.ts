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
