// The Diagram Spec schemas (CONTEXT.md: Diagram Spec): what the AI may ask Uttar to draw.

import { describe, expect, it } from "vitest";
import { CircuitSpec, DIAGRAM_CHAPTERS, Question, chaptersFor } from "./index.ts";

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

describe("DIAGRAM_CHAPTERS", () => {
  it("names only Chapters that are in their Subject's chapter list", () => {
    for (const bySubject of Object.values(DIAGRAM_CHAPTERS)) {
      for (const [subjectId, chapters] of Object.entries(bySubject)) {
        for (const chapter of chapters) expect(chaptersFor(subjectId), `${subjectId}: ${chapter}`).toContain(chapter);
      }
    }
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
  });
});
