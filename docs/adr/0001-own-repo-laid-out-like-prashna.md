# Its own repo, laid out like Prashna

Uttar is one 3,100-line `index.html` that compiles React in the browser with Babel from a CDN, with no tests and no build. Prashna had the same problem and was rebuilt on Vite + React + TypeScript with a Cloudflare Worker, Astro + Tailwind for its Landing Page, and Playwright and Vitest tests. We decided to rebuild Uttar the same way, in its own repo (`ambik99/Uttar`), with a copy of Prashna's setup, its own Cloudflare Worker and its own pull request previews.

## Layout

| Folder | What it is |
|---|---|
| `apps/app/` | The app: Vite + React + TypeScript. |
| `apps/landing/` | The Landing Page: Astro + Tailwind. |
| `packages/content/` | Zod schemas and data shared by the app, the Worker and the notes script: the Subjects with their Section Patterns, the chapter lists, the Practice Paper schema, the Chapter Notes schema and the Offline Question Bank. |
| `content/notes/` | The checked Chapter Notes, one JSON file per Chapter: `content/notes/<subject-id>/<chapter-slug>.json`. |
| `worker/` | The Cloudflare Worker for `/uttar/api/*`. |
| `scripts/` | `assemble.mjs` (builds `dist/uttar/…`), `serve.mjs`, `generate-notes.mjs`. |
| `tests/` | Playwright browser tests against `dist/`, and Vitest unit tests. |

npm workspaces, one `wrangler deploy`. Repo docs follow Prashna's shape: `AGENTS.md`, `CLAUDE.md`, `CONTEXT.md`, `PRODUCT.md`, `DESIGN.md`, `docs/adr/`, `docs/agents/`, `docs/development.md`, `docs/hosting.md`.

## Considered Options

- **Its own repo, a copy of Prashna's setup (chosen).** The later shared domain routes `/uttar/*` to Uttar's Worker and `/prashna/*` to Prashna's with Cloudflare route patterns. Uttar stays the maker's own project, with its own issues, and the shared domain stays mostly configuration.
- **Uttar inside the Prashna repo.** One Worker for both, the shared domain is trivial and the AI plumbing is written once. Rejected: Uttar loses its own repo and issues, and a broken build in one app would block the other's deploy.
- **Own repos plus a "front door" project for the shared domain.** The chosen option plus a home-page project. Not needed until the domain exists; it can be added on top later.

## Consequences

- The AI plumbing (the Gemini call, limits, Turnstile) is copied from Prashna's `worker/src/`, not shared. A fix in one app must be repeated in the other. There is no shared code package between the two.
- Saved data is checked by Zod schemas with a `version` field (the Attempt in progress, Results and Friend Codes), kept in `localStorage` as today.
- Today's app runs at a different address, so there is no saved data to bring over.
- Component structure, state management and the file split inside `apps/app` are left to the builder.
