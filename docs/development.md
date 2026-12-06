# Development

The app is built with Vite + React + TypeScript and the Landing Page with Astro + Tailwind, laid out like Prashna (`docs/adr/0001`). Everything is served under `/uttar/` (`docs/adr/0004`). TypeScript is strict everywhere (`tsconfig.base.json`, and Astro's strict preset for the Landing Page).

## Layout

| Folder | What it is |
|---|---|
| `apps/app/` | The app in Vite + React + TypeScript (`@uttar/app`), served at `/uttar/app/`. `src/components/` holds the screens (Practice tab, Exam Screen, Scorecard, Results, Notes tab); `src/practice/` the logic under them: scoring, Friend Codes and the device data read through versioned Zod schemas, each unit-tested; `src/notes/` reads Chapter Notes and keeps them for offline use in the Cache API (`uttar-notes-v1`), network first, and builds the Report a Mistake email. `src/sw.ts` is the offline copy (copied from Prashna's): built into `sw.js` by `vite-plugin-pwa` with every app file listed in, scoped to `/uttar/app/`, it serves the app from the cache, checks for new versions against the deployed `files.json` and keeps the notes cache across updates; anything outside `/uttar/app/` (the Worker at `/uttar/api/*`, the notes) goes to the network and is never stored by it. `src/components/UpdateNotice.tsx` offers Refresh when a new version has downloaded, and waits while an Attempt is in progress. |
| `apps/app/public/` | Plain files served as they are: `tokens.css` (every design value, see `DESIGN.md`), `fonts.css` and `fonts/` (self-hosted Inter, Noto Sans Devanagari and Noto Sans Bengali), `theme.js` and `theme-toggle.css` (the light and dark theme, copied from Prashna), `manifest.json` and the उ icons, and `get-app.js` and `get-app.css` (Get the App, copied from Prashna and shared with the Landing Page, which loads them from `/uttar/app/`). |
| `apps/landing/` | The Landing Page in Astro + Tailwind (`@uttar/landing`), served at `/uttar/`: a copy of Prashna's Landing Page (launch, hero, tour, feature cards, Results, Subjects, privacy, maker and FAQ, closing, footer) in Uttar's words and colours. One component per section in `src/components/`; `src/landing.ts` runs the launch animation, scroll reveals, rotating hero line and tour. `src/styles.css` switches Tailwind's default theme off (its names clash with `tokens.css`) and reads the `--landing-*` values in `apps/app/public/tokens.css`, Prashna's Landing Page palette tinted toward Uttar's teal. It loads the app's fonts, theme toggle and Get the App from `/uttar/app/`, and its own Newsreader display face from `public/fonts/`. Every path is relative, so it works under `/uttar/`. The footer's contact email is `CONTACT_EMAIL` in `packages/content/src/contact.ts`, the same constant as Report a Mistake. The screenshots in `public/images/` are made by `scripts/make-screenshots.mjs`. |
| `packages/content/` | Zod schemas and data shared by the app, the Worker and the notes script (`@uttar/content`): the Subject catalogue (`subjects.ts`) and chapter lists (`chapters.ts`), one entry per NCERT chapter or syllabus unit, checked by the `Subject` and `ChapterList` schemas in `catalogue.ts`, with the CBSE 2026-27 curriculum document each was checked against in `sources.ts` (not shipped in the app); the `PracticePaper` and `Question` schemas (`practicePaper.ts`); the Offline Question Bank (`questionBankData.json`, checked by `questionBank.ts`) and `buildOfflinePaper`, which makes a paper from real bank Questions only; the `ChapterNotes` and `NotesIndex` schemas and `chapterSlug` (`chapterNotes.ts`); and `sanitizeSvg` (`sanitizeSvg.ts`, imported as `@uttar/content/sanitizeSvg` because it needs a DOM), which cleans a Diagram before it is shown. |
| `content/notes/` | The checked Chapter Notes, one JSON file per Chapter: `content/notes/<subject-id>/<chapter-slug>.json` (`docs/adr/0003`), where the slug is `chapterSlug(chapter)`. Each file must parse with the `ChapterNotes` schema and name a Subject and Chapter in the catalogue (`packages/content/src/notesFiles.test.ts`). The first files are the 3 hand-written notes from the old app. |
| `worker/` | The Cloudflare Worker. It answers `/uttar/api/*` and redirects `/` to `/uttar/`; Cloudflare serves everything else from `dist/`. `POST /uttar/api/paper` writes an AI Practice Paper (`paperRoute.ts`): the Turnstile check (`turnstile.ts`), the hourly and daily limits in the `LimitsObject` Durable Object (`limits.ts`), the plan, prompt and answer checks (`paper.ts`), and the one Gemini call (`gemini.ts`). The request and response shapes are in `packages/content/src/paperRequest.ts`. |
| `scripts/assemble.mjs` | Puts the served site together in `dist/uttar/`: the Landing Page, the app at `app/`, and the notes at `notes/`, with an `index.json` per Subject listing the slugs of its Chapters with notes. |
| `scripts/generate-notes.mjs` | Writes Chapter Notes with Gemini (`docs/adr/0003`), on a developer's machine only, never in CI or the Worker: `GEMINI_API_KEY=… node scripts/generate-notes.mjs --subject 10-science [--chapter <chapter-slug>] [--force]`. One call per Chapter; the model writes the summary and Topics (each with its Elaborate section) and the script adds the Subject, Chapter and language, sanitises each Diagram, checks the result against the `ChapterNotes` schema, retries a failed Chapter once, then reports it and moves on. It never overwrites an existing file without `--force`. It prints the checklist to paste into the Subject's pull request and the cost of the run. The work is in `scripts/generateNotes.ts`, unit-tested with Gemini replaced by a stand-in. Try one Chapter with `--chapter` before a whole Subject. |
| `scripts/make-screenshots.mjs` | Takes the Landing Page's screenshots (the Practice tab, the Exam Screen, the Scorecard and Chapter Notes, on a phone and a computer) from the built app into `apps/landing/public/images/` as WebP. Needs ffmpeg. Run `npm run build` then `node scripts/make-screenshots.mjs` after changing how the app looks. |
| `scripts/make-icons.mjs` | Draws the उ icons into `apps/app/public/` with the app's own Devanagari font. Run `node scripts/make-icons.mjs` after changing the accent colour. |
| `scripts/serve.mjs` | Serves `dist/` the way Cloudflare does, for the browser tests and for looking at the site. |
| `index.html` | Not the app: the page the old GitHub Pages address serves, pointing Students to the new one (`docs/hosting.md`). Not part of the build. |

## Commands

```
npm install
npm run build          # builds apps/app and apps/landing, then assembles dist/
npm run typecheck
npm run test:unit      # Vitest: packages/content, apps/app/src, the Worker and scripts/
npm run test:browser   # Playwright, against dist/ (see tests/README.md)
npm test               # all of the above, with the app built in test mode (Cloudflare's Turnstile test key)
npm run serve          # serves dist/ at http://localhost:4173/uttar/
npm run dev            # wrangler dev: dist/ plus the Worker, as on Cloudflare
```

## Deploying

Cloudflare runs `wrangler deploy` for `main` and `wrangler preview` for pull requests. Wrangler runs `npm run build` first (the `build` block in `wrangler.jsonc`), then uploads `dist/` and the Worker. See `docs/hosting.md`.
