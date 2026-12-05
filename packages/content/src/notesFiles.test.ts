// @vitest-environment jsdom
// The checked Chapter Notes in content/notes/: every file must parse and match
// the Subject catalogue, so a bad file fails here and not on a Student's phone.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ChapterNotes, chaptersFor, notesFileName, subjects } from "./index.ts";
import { sanitizeSvg } from "./sanitizeSvg.ts";

const NOTES = join(import.meta.dirname, "../../../content/notes");

const files = readdirSync(NOTES)
  .filter((folder) => statSync(join(NOTES, folder)).isDirectory())
  .flatMap((folder) =>
    readdirSync(join(NOTES, folder)).map((name) => ({
      folder,
      name,
      read: () => JSON.parse(readFileSync(join(NOTES, folder, name), "utf8")) as unknown,
    })),
  );

describe("the notes files in content/notes/", () => {
  it("include the 3 hand-written Chapter Notes", () => {
    expect(files.map((f) => `${f.folder}/${f.name}`)).toEqual(
      expect.arrayContaining([
        "10-science/ch-9-light-reflection-and-refraction.json",
        "10-science/ch-11-electricity.json",
        "10-math-std/ch-8-introduction-to-trigonometry.json",
      ]),
    );
  });

  for (const file of files) {
    it(`${file.folder}/${file.name} parses and names a Subject and Chapter in the catalogue`, () => {
      const parsed = ChapterNotes.safeParse(file.read());
      expect(parsed.error?.issues ?? []).toEqual([]);
      const notes = parsed.data!;

      const subject = subjects.find((s) => s.id === notes.subjectId);
      expect(subject, notes.subjectId).toBeDefined();
      expect(file.folder).toBe(notes.subjectId);
      expect(chaptersFor(notes.subjectId)).toContain(notes.chapter);
      expect(file.name).toBe(notesFileName(notes.chapter));
      expect(notes.language).toBe(subject?.language ?? "english");

      for (const topic of notes.topics) {
        if (topic.diagram) expect(sanitizeSvg(topic.diagram.svg), topic.title).toMatch(/^<svg/);
      }
    });
  }
});
