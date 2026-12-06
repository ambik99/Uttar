# Browser tests

The tests drive the real site in a browser with [Playwright](https://playwright.dev), the way a Student uses it. They check only what a Student can observe: what the pages show, where links lead, and what survives a reload.

## Running them

First time only:

```
npm install
npm run test:install-browsers
```

Then:

```
npm test
```

`npm test` builds the site into `dist/` (the app in Vite's test mode, with Cloudflare's always-passing Turnstile test site key from `apps/app/.env.test`; the tests stand in for the Turnstile script and the Worker), type-checks, runs the unit tests (Vitest), then runs these browser tests against `dist/` with a local server it starts automatically (`scripts/serve.mjs`, which serves `dist/` the way Cloudflare does). To run only the browser tests against the last build, use `npm run test:browser`. To look at the site yourself, run `npm run build` and `npm run serve`, then open http://localhost:4173/uttar/ for the Landing Page, or http://localhost:4173/uttar/app/ for the app. See `docs/development.md` for the project layout.

The Worker (`/uttar/api/*`) isn't served by `scripts/serve.mjs`; its unit tests are in `worker/src/`.

`old-address.spec.mjs` checks the page the old GitHub Pages address serves (the repo root's `index.html`, see `docs/hosting.md`), by serving it at its real address with `page.route`. It also checks that no file in the repo asks for or stores an API key.

Service workers are blocked in every test (`playwright.config.mjs`), so the offline copy can't serve stale files between runs. The tests that check it, `offline.spec.mjs` and `update-notice.spec.mjs`, turn it back on with `test.use({ serviceWorkers: "allow" })`. The real-deployment tests in `update-notice.spec.mjs` start their own server, because Playwright's routes can't change `sw.js`.

## Writing tests

- Act like a Student: click, type, choose options, open and close the app.
- Find elements by their role, label or visible text, never by CSS classes or IDs, so layout and code changes don't break tests.
- Assert on what the Student sees, using known-good values, not values recomputed the way the app computes them.
- Use the glossary's terms (`CONTEXT.md`) in test names.
