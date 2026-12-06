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

Workers Logs are on (`observability` in `wrangler.jsonc`, so a deploy keeps them on). Read them in the Cloudflare dashboard under the Worker's Observability tab, or live with `npx wrangler tail`. They hold Cloudflare's invocation log for each request the Worker handles (`/uttar/api/*` and `/`). The Worker's own `paper call` lines are there too (see above). Static files (the Landing Page, the app and the notes) are served without running the Worker, so they aren't logged.

## AI Practice Papers

`POST /uttar/api/paper` (`worker/src/paperRoute.ts`, `docs/adr/0002`) needs, once, in the Cloudflare dashboard or with Wrangler. Uttar has its own key, widget and cap, separate from Prashna's:

- **Gemini key** (paid tier): `npx wrangler secret put GEMINI_API_KEY`.
- **Turnstile**: Uttar's widget is on the ambik99 Cloudflare account (Turnstile → Uttar, managed mode, hostname `uttar.ambik99.workers.dev`). Its site key (public) is `TURNSTILE_SITE_KEY` in `apps/app/src/practice/aiPaper.ts`; put its secret key in the Worker with `npx wrangler secret put TURNSTILE_SECRET_KEY`. The app sends the action `paper`, and the Worker accepts a token only when Cloudflare confirms that action and a hostname listed in `TURNSTILE_HOSTNAMES` (`vars` in `wrangler.jsonc`). A new hostname (a custom domain, or the preview hostnames) must be added both to the widget's domains and to `TURNSTILE_HOSTNAMES`.
- **Limits**: nothing to set up. 5 AI Practice Papers an hour for each IP address and $3 a day for Uttar (India time), counted by the `LIMITS` Durable Object in `wrangler.jsonc`, which is created on the first deploy. Each pull request preview gets its own, empty copy.

Pull request previews need the same two secrets to write papers.

For `npm run dev`, use Cloudflare's Turnstile test keys, which always pass. Put the secrets in `.dev.vars` (never committed), and build the app with the test site key (`VITE_TURNSTILE_SITE_KEY=1x00000000000000000000AA npm run dev`):

```
GEMINI_API_KEY=...
TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA
TURNSTILE_HOSTNAMES=localhost,example.com
```

(The test secret reports the hostname `example.com` and no action; the Worker lets that through only for the test secret's results.)

Each call to Gemini is logged as a `paper call` line with its cost, the model's finish reason and any problem with the answer, so the cost per paper can be read off real generations. No paper text or IP address is logged.

## The old address on GitHub Pages

Before the rebuild, Uttar was one `index.html` published on GitHub Pages at https://ambik99.github.io/Uttar/ (from `main`, the repo root). That address now serves a short page, the `index.html` at the repo root, that points Students to https://uttar.ambik99.workers.dev/uttar/. The old app itself is in git history (`git show 9e21d3d:index.html`). `tests/old-address.spec.mjs` checks the page, and that no file in the repo asks for or stores an API key.

Browsers keep each address's saved data apart, so nothing a Student saved on the old address carries over: the Attempt in progress, saved papers and results, Friend Codes, their name, and any AI notes. The new app doesn't read the old `uttar_*` entries even on the same address. The old app also kept each Student's own Gemini or OpenRouter API key in the browser; the new one never asks for a key, and the page on the old address removes the old key entries (`uttar_universal_api_key`, `uttar_gemini_key`, `uttar_ai_provider`, `uttar_ai_model`, `uttar_custom_model`) the next time a Student opens it.

After a few weeks (the maker decides when), turn GitHub Pages off: Settings → Pages → Build and deployment → Source: **None** (or `gh api -X DELETE repos/ambik99/Uttar/pages`). Then delete `index.html` and `.nojekyll` from the repo root and this section's mention of them. Until then, `.nojekyll` stops GitHub from running Jekyll over the repo, so Pages serves the files as they are.
