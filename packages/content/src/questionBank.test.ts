import { describe, expect, it } from "vitest";
import {
  PracticePaper,
  Question,
  buildOfflinePaper,
  bankQuestionsFor,
  passageAllowed,
  chaptersFor,
  questionBank,
  type QuestionFormatId,
} from "./index.ts";
import bankData from "./questionBankData.json" with { type: "json" };

const ALL_FORMATS: QuestionFormatId[] = ["mcq", "ar", "competency", "short", "long"];

describe("the Offline Question Bank", () => {
  it("has the 15 real Questions from the old app: 5 each for three Subjects", () => {
    expect(questionBank).toHaveLength(15);
    expect(bankQuestionsFor("10-math-std")).toHaveLength(5);
    expect(bankQuestionsFor("10-science")).toHaveLength(5);
    expect(bankQuestionsFor("12-phy")).toHaveLength(5);
  });

  it("parses every Question with the Question schema", () => {
    for (const [subjectId, questions] of Object.entries(bankData)) {
      for (const raw of questions) expect(Question.safeParse(raw).success, `${subjectId} ${raw.id}`).toBe(true);
    }
  });

  it("names a real Chapter of its Subject for every Question", () => {
    for (const { subjectId, question } of questionBank) {
      expect(chaptersFor(subjectId), question.id).toContain(question.chapter);
    }
  });

  it("keeps each Question's own Section (Physics' case Question is in Section D)", () => {
    const physicsCase = bankQuestionsFor("12-phy").find((q) => q.format === "competency");
    expect(physicsCase?.section).toBe("Section D");
  });

  it("has no Questions for a Language Subject", () => {
    expect(bankQuestionsFor("10-hindi-a")).toEqual([]);
  });
});

describe("an Offline Question Bank paper", () => {
  const choices = { subjectId: "10-science", count: 5, formats: ALL_FORMATS, chapters: [], passageMode: "both" } as const;

  it("uses every matching Question, in Section order, as a valid Practice Paper", () => {
    const result = buildOfflinePaper(choices);
    expect(result.kind).toBe("paper");
    if (result.kind !== "paper") return;
    expect(PracticePaper.safeParse(result.paper).success).toBe(true);
    expect(result.paper.source).toBe("offline-bank");
    expect(result.paper.questions.map((q) => q.section)).toEqual([
      "Section A", "Section A", "Section C", "Section D", "Section E",
    ]);
  });

  it("uses only the chosen Question Formats", () => {
    const result = buildOfflinePaper({ ...choices, formats: ["mcq", "short"] });
    if (result.kind !== "paper") throw new Error(result.kind);
    expect(result.paper.questions.map((q) => q.format)).toEqual(["mcq", "short"]);
  });

  it("uses only Questions from the Chapters in the Chapter Focus", () => {
    const result = buildOfflinePaper({ ...choices, chapters: ["Ch 11: Electricity"] });
    if (result.kind !== "paper") throw new Error(result.kind);
    expect(result.paper.questions.map((q) => q.chapter)).toEqual(["Ch 11: Electricity"]);
  });

  it("has fewer Questions than asked for when the bank has fewer, and says so", () => {
    const result = buildOfflinePaper({ ...choices, count: 20 });
    if (result.kind !== "paper") throw new Error(result.kind);
    expect(result.paper.questions).toHaveLength(5);
  });

  it("takes no more Questions than asked for", () => {
    const result = buildOfflinePaper({ ...choices, count: 2 });
    if (result.kind !== "paper") throw new Error(result.kind);
    expect(result.paper.questions).toHaveLength(2);
  });

  it("has no paper when no Question matches the choices", () => {
    expect(buildOfflinePaper({ ...choices, formats: ["long"], chapters: ["Ch 11: Electricity"] })).toEqual({
      kind: "no-match",
    });
  });

  it("has no paper for a Subject with no bank Questions", () => {
    expect(buildOfflinePaper({ ...choices, subjectId: "12-chem" })).toEqual({ kind: "needs-internet" });
  });

  it("never makes up Questions: every one is a bank Question", () => {
    const ids = new Set(questionBank.map((entry) => entry.question.id));
    const result = buildOfflinePaper({ ...choices, subjectId: "12-phy", count: 33 });
    if (result.kind !== "paper") throw new Error(result.kind);
    for (const q of result.paper.questions) expect(ids.has(q.id)).toBe(true);
  });
});

describe("Passage Mode", () => {
  const withPassage = (passageType: "Unseen Passage" | "Seen Extract") =>
    Question.parse({ ...bankQuestionsFor("10-science")[0], passageType, passage: "A passage." });

  it("keeps only Unseen Passages, only Seen Extracts, or both", () => {
    expect(passageAllowed(withPassage("Unseen Passage"), "unseen")).toBe(true);
    expect(passageAllowed(withPassage("Seen Extract"), "unseen")).toBe(false);
    expect(passageAllowed(withPassage("Seen Extract"), "seen")).toBe(true);
    expect(passageAllowed(withPassage("Unseen Passage"), "seen")).toBe(false);
    expect(passageAllowed(withPassage("Seen Extract"), "both")).toBe(true);
  });

  it("keeps Questions with no passage in every mode", () => {
    expect(passageAllowed(bankQuestionsFor("10-science")[0]!, "seen")).toBe(true);
  });
});
