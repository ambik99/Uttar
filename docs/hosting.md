# Hosting

Uttar is served by Cloudflare as a Worker with static files, on Prashna's Cloudflare account. Everything is under `/uttar/` (`docs/adr/0004`):

- Landing Page: https://uttar.ambik99.workers.dev/uttar/
- App: https://uttar.ambik99.workers.dev/uttar/app/
- The site root, https://uttar.ambik99.workers.dev/, redirects to `/uttar/`.
- Health check: https://uttar.ambik99.workers.dev/uttar/api/health answers `{ "ok": true }`.

Once the repo is connected to Cloudflare (see "Connecting the repo" below), every push to `main` deploys, and every pull request gets its own preview link, posted as a comment on the pull request. Wrangler runs `npm run build` first (the `build` block in `wrangler.jsonc`) and uploads the built site in `dist/` with the Worker (see `docs/development.md`).

`wrangler.jsonc` holds the settings: folder URLs open their `index.html` (and a folder URL without its trailing slash redirects to the one with it), missing files answer 404, and only `/uttar/api/*` and `/` run the Worker; everything else is served straight from `dist/`.

The browser tests serve `dist/` the same way (`scripts/serve.mjs`), including the redirect from `/`.

## Connecting the repo (once)

Done in the Cloudflare dashboard, on Prashna's account:

1. **Workers & Pages → Create → Import a repository**, choose `ambik99/Uttar` (allow the Cloudflare GitHub app to see it if asked).
2. Project name `uttar` (it must match `name` in `wrangler.jsonc`), production branch `main`.
3. Build command: leave empty (Wrangler runs `npm run build` itself). Deploy command: `npx wrangler deploy`.
4. Turn on **Preview Builds** and check the Preview command is `npx wrangler preview`. Workers Builds then makes a Preview for each pull request and comments its link on it.

## Logs

Workers Logs are on (`observability` in `wrangler.jsonc`, so a deploy keeps them on). Read them in the Cloudflare dashboard under the Worker's Observability tab, or live with `npx wrangler tail`. They hold Cloudflare's invocation log for each request the Worker handles (`/uttar/api/*` and `/`). Static files (the Landing Page, the app and the notes) are served without running the Worker, so they aren't logged.

## AI Practice Papers

Arrive with #9: Uttar's own Gemini key and Turnstile widget (`docs/adr/0002`).

## GitHub Pages

Today's app, `index.html` at the repo root, is still published on GitHub Pages at https://ambik99.github.io/Uttar/ until #12. The `.nojekyll` file stops GitHub from running Jekyll over the new source folders, so Pages serves the files as they are.
