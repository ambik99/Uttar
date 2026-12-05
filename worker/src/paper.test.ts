// Planning an AI Practice Paper, the prompt, and reading the model's answer.

import { describe, expect, it } from "vitest";
import { buildPrompt, formatCounts, planPaper, readModelPaper, responseSchema, sectionFor, type ModelQuestion } from "./paper.ts";
import { modelAnswer, modelQuestion, scienceRequest } from "./testing/papers.ts";

describe("formatCounts", () => {
  it("shares a Question Count across the formats like a board paper, every chosen format at least once", () => {
    expect(formatCounts(20, ["mcq", "ar", "competency", "short", "long"])).toEqual({ mcq: 10, ar: 2, competency: 2, short: 4, long: 2 });
    expect(formatCounts(5, ["mcq", "ar", "competency", "short", "long"])).toEqual({ mcq: 1, ar: 1, competency: 1, short: 1, long: 1 });
    expect(formatCounts(7, ["short"])).toEqual({ short: 7 });
  });

  it("adds up to the Question Count for every count and choice", () => {
    const all = ["mcq", "ar", "competency", "short", "long"] as const;
    for (let count = 1; count <= 39; count++) {
      for (let size = 1; size <= all.length; size++) {
        const counts = formatCounts(count, all.slice(0, size));
        expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(count);
      }
    }
  });

  it("gives the bigger formats first when there are fewer Questions than formats", () => {
    expect(formatCounts(2, ["mcq", "ar", "competency", "short", "long"])).toEqual({ mcq: 1, short: 1 });
  });
});

describe("sectionFor", () => {
  it("follows the Section Pattern's order of Long Answers and Case-Based Questions", () => {
    expect(["mcq", "ar", "short", "long", "competency"].map((f) => sectionFor("10-science", f as never))).toEqual([
      "Section A", "Section A", "Section C", "Section D", "Section E",
    ]);
    expect(sectionFor("12-phy", "competency")).toBe("Section D");
    expect(sectionFor("12-phy", "long")).toBe("Section E");
    // "Passage/Cartoon/Map" in Section D comes before the Long Answers in E.
    expect(sectionFor("12-pol", "competency")).toBe("Section D");
    expect(sectionFor("12-pol", "long")).toBe("Section E");
  });
});

describe("buildPrompt", () => {
  it("asks for the exact count of each format, from the Chapter Focus, at the board standard", () => {
    const prompt = buildPrompt(planPaper(scienceRequest({ count: 20, chapters: ["Ch 11: Electricity"] })));
    expect(prompt).toContain("Class 10 Science (CBSE code 086)");
    expect(prompt).toContain("exactly 20 Questions");
    expect(prompt).toContain("10 MCQ (1 mark each)");
    expect(prompt).toContain("4 Short Answer (3 marks each, 50–80 words)");
    expect(prompt).toContain("Ch 11: Electricity");
    expect(prompt).not.toContain("Ch 1: Chemical Reactions");
    expect(prompt).toContain("Sec A: 20 MCQs/A-R (1M)");
  });

  it("asks for a Language Subject's paper in its own language and Passage Mode", () => {
    const prompt = buildPrompt(planPaper(scienceRequest({ schoolClass: "10", subjectId: "10-hindi-a", chapters: [], passageMode: "unseen", formats: ["competency", "short"], count: 4 })));
    expect(prompt).toContain("in Hindi, in Devanagari script");
    expect(prompt).toContain("Unseen Passage");
  });
});

describe("responseSchema", () => {
  it("lets the model choose only the asked-for formats and the focused Chapters", () => {
    const schema = responseSchema(planPaper(scienceRequest({ formats: ["mcq", "long"], chapters: ["Ch 11: Electricity"] })));
    const item = schema.properties.questions.items.properties;
    expect(item.format.enum).toEqual(["mcq", "long"]);
    expect(item.chapter.enum).toEqual(["Ch 11: Electricity"]);
    expect(item.passageType.enum).toEqual(["None", "Case Study", "Source"]);
  });
});

describe("readModelPaper", () => {
  const plan = planPaper(scienceRequest({ count: 5 }));
  const five = (): ModelQuestion[] => ["long", "mcq", "competency", "short", "ar"].map((format) => modelQuestion(format as never));

  it("turns the answer into a Practice Paper in Section order with marks, Sections and ids set by Uttar", () => {
    const read = readModelPaper(modelAnswer(five()), plan);
    if (!read.ok) throw new Error(read.problem);
    const { paper } = read;
    expect(paper).toMatchObject({ version: 1, subjectId: "10-science", source: "ai" });
    expect(paper.questions.map((q) => [q.format, q.section, q.marks])).toEqual([
      ["mcq", "Section A", 1],
      ["ar", "Section A", 1],
      ["short", "Section C", 3],
      ["long", "Section D", 5],
      ["competency", "Section E", 4],
    ]);
    expect(paper.questions.map((q) => q.id)).toEqual(["ai-1", "ai-2", "ai-3", "ai-4", "ai-5"]);
  });

  it("gives Assertion–Reason Questions the four standard CBSE options", () => {
    const read = readModelPaper(modelAnswer(five()), plan);
    if (!read.ok) throw new Error(read.problem);
    const ar = read.paper.questions.find((q) => q.format === "ar");
    expect(ar).toMatchObject({
      assertion: "An assertion",
      reason: "A reason",
      options: expect.arrayContaining(["Assertion (A) is false but Reason (R) is true."]),
    });
  });

  const problems: [string, (qs: ModelQuestion[]) => unknown][] = [
    ["is not JSON", () => "{ not json"],
    ["has a Question too few", (qs) => qs.slice(1)],
    ["has the wrong mix of formats", (qs) => qs.map((q) => ({ ...q, format: "mcq" }))],
    ["has an MCQ without 4 options", (qs) => qs.map((q) => (q.format === "mcq" ? { ...q, options: ["a", "b"] } : q))],
    ["has no correct option", (qs) => qs.map((q) => (q.format === "mcq" ? { ...q, correctIndex: 4 } : q))],
    ["has a written Question without Value Points", (qs) => qs.map((q) => (q.format === "short" ? { ...q, valuePoints: [] } : q))],
    ["has a written Question without a Model Answer", (qs) => qs.map((q) => (q.format === "long" ? { ...q, modelAnswer: " " } : q))],
    ["has a case without its passage", (qs) => qs.map((q) => (q.format === "competency" ? { ...q, passage: "" } : q))],
    ["has an Assertion–Reason without its Reason", (qs) => qs.map((q) => (q.format === "ar" ? { ...q, reason: "" } : q))],
    ["names a Chapter outside the Subject", (qs) => qs.map((q) => ({ ...q, chapter: "Ch 99: Nothing" }))],
  ];
  for (const [name, change] of problems) {
    it(`says what is wrong when the answer ${name}`, () => {
      const changed = change(five());
      const read = readModelPaper(typeof changed === "string" ? changed : modelAnswer(changed as ModelQuestion[]), plan);
      expect(read.ok).toBe(false);
      if (!read.ok) expect(read.problem).not.toBe("");
    });
  }

  it("refuses a Chapter outside the Chapter Focus", () => {
    const focused = planPaper(scienceRequest({ count: 5, chapters: ["Ch 11: Electricity"] }));
    const qs = five().map((q) => ({ ...q, chapter: "Ch 5: Life Processes" }));
    expect(readModelPaper(modelAnswer(qs), focused).ok).toBe(false);
  });

  it("sets each case's passage type from the Passage Mode for a Language Subject", () => {
    const hindi = planPaper(scienceRequest({ subjectId: "10-hindi-a", chapters: [], passageMode: "seen", formats: ["competency"], count: 1 }));
    const q = { ...modelQuestion("competency"), chapter: "क्षितिज (गद्य): नेताजी का चश्मा", passageType: "Seen Extract" };
    const read = readModelPaper(modelAnswer([q]), hindi);
    if (!read.ok) throw new Error(read.problem);
    expect(read.paper.questions[0]).toMatchObject({ passageType: "Seen Extract" });
    expect(readModelPaper(modelAnswer([{ ...q, passageType: "Unseen Passage" }]), hindi).ok).toBe(false);
  });
});
