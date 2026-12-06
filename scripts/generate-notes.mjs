// Writes Chapter Notes with Gemini (docs/adr/0003). Run on a developer's
// machine only, never in CI or the Worker:
//
//   GEMINI_API_KEY=… node scripts/generate-notes.mjs --subject 10-science [--chapter <slug>] [--force] [--model <model>]
//
// Writes content/notes/<subject-id>/<chapter-slug>.json, leaves existing files
// alone unless --force is given, and prints the checklist for the pull request
// and what the run cost. The models are listed in generateNotes.ts, which does the work.

import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { geminiModel } from "../worker/src/gemini.ts";
import { DEFAULT_NOTES_MODEL, NOTES_MODELS, generateNotes } from "./generateNotes.ts";

const usage =
  "Usage: node scripts/generate-notes.mjs --subject <subject-id> [--chapter <chapter-slug>] [--force] [--model <model>]";

let args;
try {
  args = parseArgs({
    options: {
      subject: { type: "string" },
      chapter: { type: "string" },
      force: { type: "boolean", default: false },
      model: { type: "string", default: DEFAULT_NOTES_MODEL },
    },
  }).values;
} catch (error) {
  console.error(`${error.message}\n${usage}`);
  process.exit(2);
}
if (!args.subject) {
  console.error(usage);
  process.exit(2);
}
const settings = NOTES_MODELS[args.model];
if (!settings) {
  console.error(`Unknown model "${args.model}". Models: ${Object.keys(NOTES_MODELS).join(", ")}`);
  process.exit(2);
}
const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error("Set GEMINI_API_KEY first.");
  process.exit(2);
}

let result;
try {
  result = await generateNotes({
    subjectId: args.subject,
    chapterSlug: args.chapter,
    force: args.force,
    callModel: geminiModel(apiKey, fetch, settings),
    notesDir: fileURLToPath(new URL("../content/notes", import.meta.url)),
    log: (line) => console.log(line),
  });
} catch (error) {
  console.error(error.message);
  process.exit(2);
}

console.log(`\nWritten: ${result.written.length}, skipped: ${result.skipped.length}, failed: ${result.failed.length}`);
for (const { chapter, problem } of result.failed) console.log(`Failed: ${chapter}: ${problem}`);
if (result.checklist) console.log(`\nChecklist for the pull request:\n\n${result.checklist}`);
console.log(`\nCost of this run with ${settings.model}: $${result.cost.toFixed(4)}`);
process.exitCode = result.failed.length > 0 ? 1 : 0;
