// Diagram Specs (CONTEXT.md: Diagram Spec, docs/adr/0005): what the AI writes
// when a Question needs a Diagram. The AI never draws; Uttar checks the Diagram
// Spec here and draws it itself (drawCircuit.ts). A Diagram Spec holds only
// numbers, booleans and short names from a fixed pattern, so nothing the model
// writes is ever put into the page as text or markup.

import { z } from "zod";

/** The kinds of Diagram Uttar can draw. The app tells the Worker which ones it can show. */
export const DiagramKind = z.enum(["circuit"]);
export type DiagramKind = z.infer<typeof DiagramKind>;

/** "R1" to "R99", drawn as R₁ … R₉₉. */
export const ResistorName = z.string().regex(/^R[1-9]\d?$/);

const MAX_RESISTORS = 8;
/** Resistors from one end of the network to the other, so the drawing stays readable on a 360 px phone. */
export const MAX_WIDE = 4;

/**
 * A circuit as in NCERT Class 10 Science Chapter 11: a battery, a plug key,
 * resistors in series and parallel, an ammeter in the main line and a
 * voltmeter across one resistor. The network is a series of blocks; each block
 * is one or more parallel branches; each branch is resistors in series. A value
 * of null is unknown, shown as "?", for the Student to find.
 */
export const CircuitSpec = z
  .strictObject({
    kind: z.literal("circuit"),
    batteryVolts: z.number().positive().max(1000).nullable(),
    resistors: z
      .array(z.strictObject({ name: ResistorName, ohms: z.number().positive().max(1_000_000).nullable() }))
      .min(1)
      .max(MAX_RESISTORS),
    blocks: z
      .array(z.strictObject({ branches: z.array(z.array(ResistorName).min(1).max(3)).min(1).max(4) }))
      .min(1)
      .max(4),
    ammeter: z.boolean(),
    voltmeterAcross: ResistorName.nullable(),
    key: z.boolean(),
  })
  .superRefine((spec, context) => {
    const names = spec.resistors.map((r) => r.name);
    const used = spec.blocks.flatMap((block) => block.branches.flat());
    const problem = (message: string) => context.addIssue({ code: "custom", message });
    if (new Set(names).size !== names.length) problem("Each resistor needs its own name.");
    for (const name of new Set(used)) {
      if (!names.includes(name)) problem(`${name} is not one of the resistors.`);
      else if (used.filter((u) => u === name).length > 1) problem(`${name} is in the circuit more than once.`);
    }
    for (const name of names) if (!used.includes(name)) problem(`${name} is not in the circuit.`);
    const wide = spec.blocks.reduce((sum, block) => sum + Math.max(...block.branches.map((b) => b.length)), 0);
    if (wide > MAX_WIDE) problem(`A circuit can be at most ${MAX_WIDE} resistors wide.`);
    if (spec.voltmeterAcross !== null && !names.includes(spec.voltmeterAcross)) {
      problem("The voltmeter must be across one of the resistors.");
    }
  });
export type CircuitSpec = z.infer<typeof CircuitSpec>;

/** The Chapters, by Subject, whose Questions may have each kind of Diagram. */
export const DIAGRAM_CHAPTERS: Record<DiagramKind, Record<string, readonly string[]>> = {
  circuit: {
    "10-science": ["Ch 11: Electricity"],
    "12-phy": ["Ch 3: Current Electricity"],
  },
};

/** The kinds of Diagram that fit a paper on these Chapters of a Subject. */
export function diagramKindsFor(subjectId: string, chapters: readonly string[]): DiagramKind[] {
  return DiagramKind.options.filter((kind) => (DIAGRAM_CHAPTERS[kind][subjectId] ?? []).some((c) => chapters.includes(c)));
}

/** A Question's Diagram Spec: one kind for now; ray diagrams and geometry follow (#25). */
export const DiagramSpec = z.discriminatedUnion("kind", [CircuitSpec]);
export type DiagramSpec = z.infer<typeof DiagramSpec>;
