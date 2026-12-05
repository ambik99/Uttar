# Uttar rebuild: design

Date: 2026-12-04. Status: draft, reviewed by a builder check; awaiting the maker's approval.

## Intent

Uttar (उत्तर, "answer") is the student companion to Prashna (प्रश्न, "question"). Prashna helps CBSE teachers set question papers. Uttar helps Class 10 and Class 12 CBSE students prepare for their board exams: it writes practice papers, runs them as a timed exam, shows chapter notes with diagrams, and lets students mark their own answers and compare scores with friends.

Today Uttar is one 3,100-line `index.html` that Gemini wrote. It compiles React in the browser with Babel from a CDN, and each student must paste their own Gemini or OpenRouter API key. Most students have no key, so most students get only the small offline question bank.

The rebuild gives Uttar the same footing Prashna has: a real build, tests, an installable offline app, a Landing Page, and AI that works for every student without a key. It is done the same way Prashna was: a spec issue, split into tickets, one branch and one pull request per ticket.

Later, one shared domain (for example `abc.com`) will serve both apps at `abc.com/prashna` and `abc.com/uttar`. Uttar is built for that from the start.

## Goals

1. Every feature in today's `index.html` still works, with honest labels (see "Feature inventory" below).
2. Students never see or need an API key. AI practice papers come from one Gemini key behind a Cloudflare Worker, protected the way Prashna's is.
3. Chapter notes are generated in advance, reviewed by a person, committed to the repo, and served as static files. No AI runs for notes once Uttar is live.
4. Uttar is an installable web app (PWA) that works offline, with an Update Notice, like Prashna.
5. A Landing Page introduces Uttar and offers Get the App.
6. Everything is served under the path `/uttar/`, so it can move to `abc.com/uttar/` with configuration only.

## Non-goals

- Accounts, sign-in, or any server-side store of student data.
- AI marking of written answers. Students keep marking their own written answers against the Marking Scheme.
- A server-side leaderboard. Friend comparison stays as copy-and-paste `UTTAR-…` codes.
- The shared `abc.com` domain itself and its home page. That is a later, separate piece of work (see "The shared domain").
- A shared code package between Prashna and Uttar. The AI plumbing is copied (see Approaches).
- Growing the offline question bank beyond what exists today.

## Anti-goals (would make this a failure even if it works)

- A student is asked for an API key, or can reach the Gemini key.
- Notes that no person has checked are shown to students as finished notes.
- AI spending with no ceiling.
- A student's answers, scores or name leave the device, except a friend code the student copies on purpose.
- Uttar looks like an official CBSE or NCERT product.

## Decisions taken with the maker

| Decision | Choice |
|---|---|
| Who pays for AI | One Gemini key behind a Cloudflare Worker, as in Prashna: Turnstile bot check, per-IP limit, daily spending cap. The bring-your-own-key code is removed. |
| Chapter notes | Generated in advance for every chapter, reviewed, committed to the repo as content. Corrections go through pull requests. No AI for notes at run time. |
| Practice papers | Generated fresh for each attempt by the Worker. The only AI that counts against a student's limit. |
| Repo and hosting | Its own repo (`ambik99/Uttar`) with a copy of Prashna's setup, its own Cloudflare Worker and pull request previews, served under `/uttar/`. |
| Who checks notes | The brother reads every chapter carefully, formulas and diagrams included, before merging it. Chapters not yet checked say "coming soon". |
| Language subjects | Hindi, Sanskrit and Bengali notes are written in that language; English notes in English. Summaries, themes, grammar rules and marking tips; formulas and diagrams are optional for these subjects. |
| Account and budget | Prashna's Cloudflare account (`uttar.ambik99.workers.dev`), with Uttar's own Gemini key, own Turnstile widget and own $3/day cap. Together the two apps can spend at most $6 a day. |

## Approaches considered for repo and hosting

1. **Own repo, a copy of Prashna's setup (chosen).** Same layout and tools as Prashna. The shared domain later routes `abc.com/uttar/*` to Uttar's Worker and `abc.com/prashna/*` to Prashna's with Cloudflare route patterns. Trade-off: the AI plumbing (Gemini call, limits, Turnstile) is copied from Prashna, so a fix in one must be repeated in the other. Chosen because Uttar stays the brother's own project with its own issues, and the shared domain stays mostly configuration.
2. **Uttar inside the Prashna repo.** One Worker for both; the shared domain is trivial and the AI plumbing is written once. Rejected: Uttar loses its own repo and issues, and a broken build in one app blocks the other's deploy.
3. **Own repos plus a "front door" project for `abc.com`.** Same as 1 plus a home-page project. Not needed until the domain exists; it can be added on top of 1 later.

## Feature inventory (what must keep working)

Taken from today's `index.html`. The first ticket writes this out in full as `docs/feature-inventory.md`, as Prashna did.

- **Subjects:** 29 subjects (11 for Class 10, 18 for Class 12), each with CBSE code, stream, maximum questions, total marks, duration and section pattern. Search and stream filter.
- **Practice paper setup:** class, subject, number of questions (capped at the subject's maximum), question formats (MCQ, Assertion–Reason, Competency/Case, Short Answer, Long Answer), optional chapter focus, passage mode for language subjects.
- **Exam screen:** live timer, questions grouped by section, question palette, mark for review, the attempt survives a reload (saved on the device), discard with confirmation, submit.
- **Scorecard:** objective questions marked automatically with explanations; written questions shown with the model answer and value points, and the student awards their own marks; accuracy and time taken; links to NCERT, DIKSHA and Khan Academy searches for each topic.
- **Friend comparison:** a `UTTAR-<class>-<code>-<score>OF<max>-<name>` code to copy and share; paste a friend's code to compare. The made-up demo friend ("Ananya Verma") is removed.
- **Chapter notes:** chapter list per subject; notes with definitions, formulas, worked examples, marking tips and SVG diagrams; an Elaborate view for more depth on a topic.
- **Offline fallback:** the built-in question bank (today: 5 real questions each for 3 subjects) when the student is offline or has reached their limit.

Changed on purpose (builder's call, for honest content): today's app fills a short paper, and notes for any chapter without hand-written ones, with made-up placeholder text ("Core NCERT principle…", where the right answer is always the first option, plus generic notes and diagrams). The rebuild drops these placeholders. An offline paper uses only real bank questions. A subject with none says "Practice papers for this subject need an internet connection", and a chapter without checked notes says "coming soon".
- **Languages:** Hindi, Sanskrit and Bengali text displays and prints correctly.

Removed on purpose: the API key setting, provider and model pickers, and the "Test key" button.

## Design

### Repo layout (mirrors Prashna)

| Folder | What it is |
|---|---|
| `apps/app/` | The app: Vite + React + TypeScript, served at `/uttar/app/`. |
| `apps/landing/` | The Landing Page: Astro + Tailwind, served at `/uttar/`. |
| `packages/content/` | Zod schemas and data shared by the app, the Worker and the notes script: the subject catalogue (with section patterns), the chapter lists, the Practice Paper schema, the Chapter Notes schema, the offline question bank. |
| `content/notes/` | The reviewed Chapter Notes, one JSON file per chapter: `content/notes/<subject-id>/<chapter-slug>.json`. |
| `worker/` | The Cloudflare Worker for `/uttar/api/*`. Copied and adapted from Prashna's `worker/src/` (`gemini.ts`, `limits.ts`, `turnstile.ts`, and a `paper.ts` in place of `generate.ts`/`paperSetter.ts`). |
| `scripts/` | `assemble.mjs` (builds `dist/uttar/…`), `serve.mjs`, `generate-notes.mjs`. |
| `tests/` | Playwright browser tests against `dist/`, and Vitest unit tests, as in Prashna. |

Repo docs copied in Prashna's shape: `AGENTS.md`, `CLAUDE.md`, `CONTEXT.md`, `PRODUCT.md`, `DESIGN.md`, `docs/adr/`, `docs/agents/`, `docs/development.md`, `docs/hosting.md`. Triage labels as in Prashna.

### Paths

- `/uttar/`: Landing Page. `/uttar/app/`: the app. `/uttar/api/*`: the Worker. `/uttar/notes/…`: the notes files.
- On the Worker's own `workers.dev` address, `/` redirects to `/uttar/`. When the shared domain arrives, only routes and allowed hostnames change.
- Vite `base` and Astro `base` are `/uttar/app/` and `/uttar/`; the service worker scope is `/uttar/app/`.

### AI Practice Papers

- `POST /uttar/api/paper` with: class, subject id, number of questions, formats, optional chapters, passage mode, and a Turnstile token. Nothing else leaves the device.
- The Worker builds the prompt from the subject catalogue in `packages/content`, calls Gemini with structured output, checks the result against the Practice Paper schema (formats, marks, correct-answer index, model answers and value points for written questions), and retries once on a bad result. It returns a whole paper; the 10-question batching in today's app moves into the Worker if one call can't produce a long paper reliably.
- Protection copied from Prashna: Turnstile (action `paper`), a per-IP limit, a daily spending cap in a `LimitsObject` Durable Object, and per-attempt cost logging. Uttar uses Prashna's Cloudflare account but its own Gemini key (`GEMINI_API_KEY` secret), its own Turnstile widget and its own cap. Starting values (builder's call, easy to change): 5 papers an hour per IP address, $3 a day for Uttar, Gemini 3.5 Flash-Lite as in Prashna.
- When the student is offline, the limit is reached or generation fails, the app offers the offline question bank and says why.

### Chapter Notes

- **Generation:** `scripts/generate-notes.mjs` runs on a developer's machine with `GEMINI_API_KEY` set, never in CI or the Worker. For a given subject (or one chapter) it writes one JSON file per chapter, checked against the Chapter Notes schema, with SVG diagrams sanitised. It doesn't overwrite a reviewed file unless asked to.
- **Elaborate:** each topic's in-depth section is generated in the same run and stored in the same file. The Elaborate button shows it. No AI at run time.
- **Languages:** Hindi, Sanskrit and Bengali notes are generated in that language, English notes in English. The schema makes formulas and diagrams optional, so literature and grammar chapters don't need them.
- **Review:** one pull request per subject. The brother reads every chapter, checking each formula, worked example and diagram, and merges only what he has checked. The generator adds a short checklist to each pull request (chapter by chapter) to make this easier. Only merged notes ship. A chapter with no notes file shows "Notes for this chapter are coming soon." The 3 hand-written notes in today's app are the first files.
- **Syllabus check first:** before any generation, the chapter lists in `packages/content` are checked against the current CBSE syllabus for 2026–27, so notes aren't written for deleted or renamed chapters.
- **Serving and offline:** notes are static files under `/uttar/notes/`. A chapter is kept for offline use once opened. A "Save this subject for offline" button stores all of a subject's notes. Notes are not all precached on install, because about 300 chapters would be several megabytes on a student's mobile data.
- **Mistakes:** every chapter has "Report a mistake", which opens a prefilled email naming the subject and chapter (most students have no GitHub account). The address is the maker's contact email, still to be filled in (as in Prashna issue #20). Fixes are pull requests.
- **Safety:** SVGs are sanitised when generated and again when shown.

### Data on the device

- Zod schemas with a `version` field for: the attempt in progress, past results, and friend comparisons (`localStorage`, as today).
- The current app runs on a different address, so there is no saved data to bring over.

### Identity and design

- Name **Uttar**, with the Devanagari उ as its icon, in the same style as Prashna's प्र but with its own accent colour, so the two read as siblings.
- A `DESIGN.md` and `tokens.css` in Prashna's shape. Phone-first: bottom tabs for Practice · Notes · Results. Self-hosted fonts (Inter, Noto Sans Devanagari, Noto Sans Bengali), no Tailwind CDN at run time.
- "Not affiliated with CBSE or NCERT" on the Landing Page and in the app's About. No CBSE logo.

### Privacy promise

"Your answers and scores stay on your device. Only the request for a practice paper is sent when you ask for one."

## Tickets (proposed order)

1. **Spec:** this design as a GitHub issue, linking the tickets.
2. **Record the decisions:** `AGENTS.md`, `CONTEXT.md`, `PRODUCT.md`, ADRs for the stack, AI behind the Worker, pre-generated notes, and serving under `/uttar/`; `docs/feature-inventory.md`; labels.
3. **Scaffold:** npm workspaces, `apps/app`, `apps/landing`, `packages/content`, `worker`, `wrangler.jsonc` with the `/uttar/` paths, the test harness, Cloudflare connected with pull request previews.
4. **Design foundations:** tokens, icon, fonts, light and dark theme.
5. **Port the app without AI:** subjects, practice setup with the offline bank, exam screen, scorecard and self-marking, friend codes. Playwright tests from the feature inventory.
6. **Notes viewer:** reads `content/notes/`, the 3 existing notes, Elaborate, coming-soon state, offline per chapter and per subject, Report a mistake.
7. **Syllabus check:** chapter lists confirmed against the 2026–27 CBSE syllabus.
8. **Notes generator:** `generate-notes.mjs`, then one pull request per subject (tracked in one issue).
9. **AI Practice Papers:** the Worker endpoint, Turnstile, limits, logging, and the app's use of it.
10. **Offline app:** service worker, Update Notice, Get the App.
11. **Landing Page:** Astro + Tailwind.
12. **Retire the GitHub Pages copy**, if one is published.

Later, separately: the shared domain (routes for `/prashna/*` and `/uttar/*`; Prashna moved under `/prashna/`; Turnstile hostnames; a home page).

## The shared domain (later)

With Cloudflare route patterns on the domain's zone, `abc.com/uttar/*` goes to Uttar's Worker and `abc.com/prashna/*` to Prashna's. Uttar needs no code change, only routes and `TURNSTILE_HOSTNAMES`. Prashna will need its own ticket to move from `/` and `/app/` to `/prashna/` and `/prashna/app/`. A new domain is a new browser origin: installed apps and saved work don't carry over from the `workers.dev` addresses, the same as when Prashna left GitHub Pages.

## Left to the builder

- Exact component structure, state management and file split inside `apps/app`.
- Prompt wording, schema field names and retry details, within the rules above.
- The exact limits and model, starting from the values above.
- Exact Tailwind and token values, within the identity above.
