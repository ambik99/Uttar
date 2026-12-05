import { describe, expect, it } from "vitest";
import { ChapterNotes, NotesIndex, chapterLists, chapterSlug, notesFileName } from "./index.ts";

const topic = {
  title: "Ohm's Law",
  explanation: "Current through a conductor is proportional to the potential difference across it.",
  definitions: [{ term: "Resistance", meaning: "The opposition a conductor offers to current." }],
  formulas: ["V = I × R"],
  workedExamples: [{ question: "6 V across 12 Ω?", solution: "I = 6 / 12 = 0.5 A" }],
  markingTips: ["Write the unit with every answer."],
  diagram: { svg: '<svg viewBox="0 0 10 10"></svg>', caption: "A circuit" },
  elaborate: {
    explanation: "A fuller explanation.",
    steps: ["Write the formula.", "Substitute with units."],
    workedExamples: [{ question: "Easy", solution: "Answer" }],
    commonMistakes: ["Forgetting units."],
    quickRevision: ["V = IR"],
  },
};

const notes = {
  version: 1,
  subjectId: "10-science",
  chapter: "Ch 11: Electricity",
  language: "english",
  summary: "Current, potential difference and resistance.",
  topics: [topic],
};

describe("the ChapterNotes schema", () => {
  it("accepts complete Chapter Notes", () => {
    expect(ChapterNotes.safeParse(notes).success).toBe(true);
  });

  it("lets a Topic leave out formulas, worked examples and the Diagram, as a Language Subject's notes do", () => {
    const { formulas: _f, workedExamples: _w, diagram: _d, ...plain } = topic;
    expect(ChapterNotes.safeParse({ ...notes, language: "hindi", topics: [plain] }).success).toBe(true);
  });

  it("needs an Elaborate section and a marking tip on every Topic", () => {
    const { elaborate: _e, ...noElaborate } = topic;
    expect(ChapterNotes.safeParse({ ...notes, topics: [noElaborate] }).success).toBe(false);
    expect(ChapterNotes.safeParse({ ...notes, topics: [{ ...topic, markingTips: [] }] }).success).toBe(false);
  });

  it("refuses notes with no Topics, an unknown field or another version", () => {
    expect(ChapterNotes.safeParse({ ...notes, topics: [] }).success).toBe(false);
    expect(ChapterNotes.safeParse({ ...notes, svgDiagram: "<svg/>" }).success).toBe(false);
    expect(ChapterNotes.safeParse({ ...notes, version: 2 }).success).toBe(false);
  });
});

describe("chapter slugs", () => {
  it("turns an English Chapter into lower case words joined by hyphens", () => {
    expect(chapterSlug("Ch 9: Light – Reflection and Refraction")).toBe("ch-9-light-reflection-and-refraction");
    expect(chapterSlug("Ch 8: Introduction to Trigonometry")).toBe("ch-8-introduction-to-trigonometry");
  });

  it("keeps Devanagari and Bengali letters with their vowel signs", () => {
    expect(chapterSlug("क्षितिज (काव्य): सूरदास के पद")).toBe("क्षितिज-काव्य-सूरदास-के-पद");
    expect(chapterSlug("গল্প: জ্ঞানচক্ষু (আশাপূর্ণা দেবী)")).toBe("গল্প-জ্ঞানচক্ষু-আশাপূর্ণা-দেবী");
  });

  it("gives every Chapter a slug of its own within its Subject", () => {
    for (const list of chapterLists) {
      const slugs = list.chapters.map(chapterSlug);
      for (const slug of slugs) expect(slug, list.subjectId).toMatch(/^[\p{L}\p{M}\p{N}]+(-[\p{L}\p{M}\p{N}]+)*$/u);
      expect(new Set(slugs).size, list.subjectId).toBe(slugs.length);
    }
  });

  it("names the notes file after the slug", () => {
    expect(notesFileName("Ch 11: Electricity")).toBe("ch-11-electricity.json");
  });
});

describe("the NotesIndex schema", () => {
  it("lists the slugs of a Subject's Chapters that have notes", () => {
    expect(NotesIndex.safeParse({ version: 1, subjectId: "10-science", slugs: ["ch-11-electricity"] }).success).toBe(true);
    expect(NotesIndex.safeParse({ version: 1, subjectId: "10-science" }).success).toBe(false);
  });
});
