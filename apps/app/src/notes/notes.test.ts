import { describe, expect, it } from "vitest";
import { subjects } from "@uttar/content";
import { mistakeMailto, readChapterNotes, readNotesIndex } from "./notes.ts";

const science = subjects.find((s) => s.id === "10-science")!;
const hindi = subjects.find((s) => s.id === "10-hindi-a")!;

const topic = {
  title: "Ohm's Law",
  explanation: "V is proportional to I.",
  definitions: [],
  markingTips: ["Write units."],
  elaborate: { explanation: "More.", steps: [], workedExamples: [], commonMistakes: [], quickRevision: ["V = IR"] },
};
const electricity = { version: 1, subjectId: "10-science", chapter: "Ch 11: Electricity", language: "english", topics: [topic] };

describe("readChapterNotes", () => {
  it("gives the notes when the file parses and is for the Chapter asked for", () => {
    const read = readChapterNotes(electricity, "10-science", "Ch 11: Electricity");
    expect(read.notes?.topics[0]?.title).toBe("Ohm's Law");
    expect(read.problem).toBeUndefined();
  });

  it("gives a problem, not notes, for a file that fails the schema", () => {
    const read = readChapterNotes({ ...electricity, topics: [] }, "10-science", "Ch 11: Electricity");
    expect(read.notes).toBeUndefined();
    expect(read.problem).toMatch(/Ch 11: Electricity/);
  });

  it("gives a problem for notes of another Subject or Chapter", () => {
    expect(readChapterNotes(electricity, "10-science", "Ch 12: Magnetic Effects of Electric Current").problem).toBeDefined();
    expect(readChapterNotes(electricity, "10-math-std", "Ch 11: Electricity").problem).toBeDefined();
  });
});

describe("readNotesIndex", () => {
  it("gives the slugs of the Chapters with notes", () => {
    expect(readNotesIndex({ version: 1, subjectId: "10-science", slugs: ["ch-11-electricity"] }, "10-science")).toEqual(
      new Set(["ch-11-electricity"]),
    );
  });

  it("gives no Chapters for a missing, broken or wrong index", () => {
    expect(readNotesIndex(undefined, "10-science").size).toBe(0);
    expect(readNotesIndex({ slugs: "x" }, "10-science").size).toBe(0);
    expect(readNotesIndex({ version: 1, subjectId: "10-sst", slugs: ["a"] }, "10-science").size).toBe(0);
  });
});

describe("mistakeMailto", () => {
  it("opens an email whose subject line and body name the Class, Subject and Chapter", () => {
    const link = mistakeMailto(science, "Ch 11: Electricity", "maker@example.com");
    expect(link.startsWith("mailto:maker@example.com?subject=")).toBe(true);
    const url = new URL(link);
    const subject = url.searchParams.get("subject");
    const body = url.searchParams.get("body");
    expect(subject).toBe("Uttar: mistake in Class 10 Science, Ch 11: Electricity");
    expect(body).toContain("Class: 10");
    expect(body).toContain("Subject: Science (086)");
    expect(body).toContain("Chapter: Ch 11: Electricity");
  });

  it("writes spaces as %20, not +, which mail apps show as it is", () => {
    const link = mistakeMailto(science, "Ch 11: Electricity", "maker@example.com");
    expect(link).toContain("Uttar%3A%20mistake%20in%20Class%2010");
    expect(link).not.toContain("+");
  });

  it("keeps Devanagari Chapter names intact", () => {
    const chapter = "क्षितिज (काव्य): सूरदास के पद";
    const body = new URL(mistakeMailto(hindi, chapter, "maker@example.com")).searchParams.get("body");
    expect(body).toContain(`Chapter: ${chapter}`);
  });

  it("leaves the address empty until the maker's email is filled in", () => {
    expect(mistakeMailto(science, "Ch 11: Electricity", "")).toMatch(/^mailto:\?subject=/);
  });
});
