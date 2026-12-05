# Chapter Notes generated in advance and checked by a person

Today Uttar writes Chapter Notes with AI on request, from the Student's own key, and fills every Chapter without notes with generic made-up text and diagrams. Nobody checks what Students read. We decided that Chapter Notes are generated in advance by a script, one file per Chapter, read and checked by a person, committed to the repo and served as static files. No AI runs for notes once Uttar is live. Corrections go through pull requests.

## How it works

- **Generation:** `scripts/generate-notes.mjs` runs on a developer's machine with `GEMINI_API_KEY` set, never in CI or the Worker. For a Subject (or one Chapter) it writes `content/notes/<subject-id>/<chapter-slug>.json`, checked against the Chapter Notes schema, with SVG Diagrams sanitised. It doesn't overwrite a checked file unless asked to.
- **Elaborate:** each Topic's deeper section is generated in the same run and stored in the same file. The Elaborate button shows it.
- **Syllabus first:** before any generation, the chapter lists in `packages/content` are checked against the CBSE syllabus for 2026–27, so notes aren't written for deleted or renamed Chapters.
- **Checking:** one pull request per Subject, with a chapter-by-chapter checklist. Uttar's maker reads every Chapter carefully, each formula, worked example and Diagram included, and merges only what he has checked. Only merged notes ship.
- **Coming soon:** a Chapter with no notes file shows "Notes for this chapter are coming soon." The 3 hand-written notes in today's app are the first files.
- **Mistakes:** every Chapter has Report a Mistake, which opens a prefilled email naming the Subject and Chapter, because most Students have no GitHub account. Fixes are pull requests.
- **Safety:** SVG Diagrams are sanitised when generated and again when shown.

## Language Subjects

Hindi, Sanskrit and Bengali notes are written in that language; English notes in English. For these Subjects the notes are summaries, themes, grammar rules and marking tips. The schema makes formulas and Diagrams optional, so literature and grammar Chapters don't need them.

## Serving and offline

Notes are static files under `/uttar/notes/`. A Chapter is kept on the device once opened, and Save for Offline keeps a whole Subject. Notes are not all stored when the app is installed, because about 300 Chapters would be several megabytes of a Student's mobile data.

## Considered Options

- **AI notes on request (today's app)**: rejected. It needs a key, costs money on every view, and shows Students notes no person has checked.
- **AI notes on request through the Worker, cached**: rejected for the same reason: unchecked notes would reach Students, which the spec names as a failure.

## Consequences

- Chapters fill in Subject by Subject as they are checked; until then they say "coming soon".
- No made-up placeholder notes are ever shown.
