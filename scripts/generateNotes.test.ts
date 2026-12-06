// @vitest-environment jsdom
// The notes generator (docs/adr/0003) with Gemini replaced by a stand-in:
// what it writes, what it retries, what it leaves alone and what it cleans.

import { existsSync, mkdtempSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ChapterNotes } from "@uttar/content";
import { beforeEach, describe, expect, it } from "vitest";
import type { CallModel, ModelAnswer } from "../worker/src/gemini.ts";
import { generateNotes } from "./generateNotes.ts";

const ELECTRICITY = "ch-11-electricity";

function modelTopic(overrides: Record<string, unknown> = {}) {
  return {
    title: "Ohm's Law",
    explanation: "Current through a conductor is proportional to the potential difference across it.",
    definitions: [{ term: "Resistance", meaning: "Opposition to current, R = V / I." }],
    formulas: ["V = I × R"],
    workedExamples: [{ question: "V = 6 V, R = 3 Ω. Find I.", solution: "I = V / R = 2 A." }],
    markingTips: ["Write the formula before substituting."],
    diagramSvg: "",
    diagramCaption: "",
    elaborate: {
      explanation: "Ohm's Law holds at constant temperature.",
      steps: ["Write V = IR.", "Substitute.", "Give the unit."],
      workedExamples: [],
      commonMistakes: ["Forgetting the unit."],
      quickRevision: ["V = IR"],
    },
    ...overrides,
  };
}

const goodAnswer = (topic = modelTopic()): ModelAnswer => ({
  text: JSON.stringify({ summary: "Current, resistance and power.", topics: [topic] }),
  cost: 0.01,
  finishReason: "STOP",
});
const badAnswer: ModelAnswer = { text: JSON.stringify({ summary: "x", topics: [] }), cost: 0.002, finishReason: "STOP" };

/** A stand-in model that gives these answers in turn, and counts its calls. */
function fakeModel(...answers: ModelAnswer[]) {
  const calls: string[] = [];
  const call: CallModel = async (prompt) => {
    calls.push(prompt);
    const answer = answers.shift();
    if (!answer) throw new Error("The stand-in model has no answers left");
    return answer;
  };
  return { call, calls };
}

let notesDir: string;
beforeEach(() => {
  notesDir = mkdtempSync(join(tmpdir(), "uttar-notes-"));
});

const run = (callModel: CallModel, options: { chapterSlug?: string; force?: boolean; subjectId?: string } = {}) =>
  generateNotes({
    subjectId: options.subjectId ?? "10-science",
    chapterSlug: "chapterSlug" in options ? options.chapterSlug : ELECTRICITY,
    force: options.force ?? false,
    callModel,
    notesDir,
    parser: new DOMParser(),
    log: () => {},
  });

const readNotes = (subjectId: string, slug: string) =>
  ChapterNotes.parse(JSON.parse(readFileSync(join(notesDir, subjectId, `${slug}.json`), "utf8")));

describe("generateNotes", () => {
  it("retries a Chapter whose answer fails the schema once, then writes the good answer", async () => {
    const model = fakeModel(badAnswer, goodAnswer());

    const result = await run(model.call);

    expect(model.calls).toHaveLength(2);
    expect(result.written).toEqual(["Ch 11: Electricity"]);
    expect(result.failed).toEqual([]);
    expect(result.cost).toBeCloseTo(0.012);
    const notes = readNotes("10-science", ELECTRICITY);
    expect(notes).toMatchObject({ version: 1, subjectId: "10-science", chapter: "Ch 11: Electricity", language: "english" });
    expect(notes.topics[0]!.title).toBe("Ohm's Law");
  });

  it("reports a Chapter that fails twice, writes no file for it, and goes on to the next Chapter", async () => {
    // A whole Subject: Chapter 1 gets a bad answer, then Gemini is down; every other Chapter is answered well.
    const chapterOne: (ModelAnswer | Error)[] = [badAnswer, new Error("Gemini answered 503")];
    const result = await run(
      async (prompt) => {
        if (!prompt.includes('"Ch 1: Chemical Reactions and Equations"')) return goodAnswer();
        const next = chapterOne.shift()!;
        if (next instanceof Error) throw next;
        return next;
      },
      { chapterSlug: undefined },
    );

    expect(chapterOne).toEqual([]);
    expect(result.failed).toEqual([{ chapter: "Ch 1: Chemical Reactions and Equations", problem: "Gemini answered 503" }]);
    expect(existsSync(join(notesDir, "10-science", "ch-1-chemical-reactions-and-equations.json"))).toBe(false);
    expect(result.written).toHaveLength(12);
    expect(result.written[0]).toBe("Ch 2: Acids, Bases and Salts");
    expect(result.checklist.split("\n")[0]).toBe(
      "- [ ] Ch 2: Acids, Bases and Salts: formulas checked, examples checked, diagrams checked",
    );
  });

  it("leaves a Chapter that already has notes alone, without calling the model, unless forced", async () => {
    const file = join(notesDir, "10-science", `${ELECTRICITY}.json`);
    mkdirSync(join(notesDir, "10-science"));
    writeFileSync(file, "checked by hand");

    const unforced = fakeModel();
    const result = await run(unforced.call);
    expect(unforced.calls).toHaveLength(0);
    expect(result.skipped).toEqual(["Ch 11: Electricity"]);
    expect(result.cost).toBe(0);
    expect(readFileSync(file, "utf8")).toBe("checked by hand");

    await run(fakeModel(goodAnswer()).call, { force: true });
    expect(readNotes("10-science", ELECTRICITY).chapter).toBe("Ch 11: Electricity");
  });

  it("removes unsafe parts of a Diagram, and drops a Diagram with no SVG left", async () => {
    const unsafe =
      '<svg viewBox="0 0 10 10" onload="alert(1)"><script>alert(2)</script><a href=" java script:alert(3)"><circle r="4"/></a></svg>';
    await run(fakeModel(goodAnswer(modelTopic({ diagramSvg: unsafe, diagramCaption: "A circle" }))).call);

    const diagram = readNotes("10-science", ELECTRICITY).topics[0]!.diagram!;
    expect(diagram.caption).toBe("A circle");
    expect(diagram.svg).toMatch(/^<svg/);
    expect(diagram.svg).toContain("<circle");
    expect(diagram.svg).not.toMatch(/onload|script|alert/i);

    await run(fakeModel(goodAnswer(modelTopic({ diagramSvg: "<p>not a drawing</p>", diagramCaption: "x" }))).call, { force: true });
    expect(readNotes("10-science", ELECTRICITY).topics[0]!.diagram).toBeUndefined();
  });

  it("drops a Diagram without a caption and half-written examples and definitions, rather than losing the Chapter", async () => {
    const topic = modelTopic({
      diagramSvg: '<svg viewBox="0 0 10 10"><circle r="4"/></svg>',
      diagramCaption: " ",
      definitions: [
        { term: "Resistance", meaning: "Opposition to current." },
        { term: "Ohm", meaning: "" },
      ],
      workedExamples: [{ question: "Find I.", solution: "" }],
    });
    const result = await run(fakeModel(goodAnswer(topic)).call);

    expect(result.written).toEqual(["Ch 11: Electricity"]);
    const written = readNotes("10-science", ELECTRICITY).topics[0]!;
    expect(written.diagram).toBeUndefined();
    expect(written.definitions).toEqual([{ term: "Resistance", meaning: "Opposition to current." }]);
    expect(written).not.toHaveProperty("workedExamples");
  });

  it("asks for a Language Subject's notes in its language, and drops empty formulas and worked examples", async () => {
    const model = fakeModel(goodAnswer(modelTopic({ formulas: [], workedExamples: [{ question: "", solution: "" }] })));
    await run(model.call, { subjectId: "10-hindi-a", chapterSlug: "क्षितिज-पाठ-1-सूरदास-के-पद" });

    expect(model.calls[0]).toContain("in Hindi, in Devanagari script");
    const notes = readNotes("10-hindi-a", "क्षितिज-पाठ-1-सूरदास-के-पद");
    expect(notes).toMatchObject({ chapter: "क्षितिज पाठ 1: सूरदास के पद", language: "hindi" });
    expect(notes.topics[0]).not.toHaveProperty("formulas");
    expect(notes.topics[0]).not.toHaveProperty("workedExamples");
  });

  it("refuses an unknown Subject or Chapter, naming the ones there are", async () => {
    await expect(run(fakeModel().call, { subjectId: "10-astrology" })).rejects.toThrow(/Unknown Subject "10-astrology".*10-science/);
    await expect(run(fakeModel().call, { chapterSlug: "ch-99" })).rejects.toThrow(/No Chapter "ch-99" in 10-science.*ch-11-electricity/);
  });
});
