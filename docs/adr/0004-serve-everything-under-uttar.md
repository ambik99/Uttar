# Serve everything under `/uttar/`

Later, one shared domain (for example `abc.com`) will serve both Prashna and Uttar, at `abc.com/prashna` and `abc.com/uttar`. We decided to serve all of Uttar under the path `/uttar/` from the start, so that move needs configuration only, not code.

## Paths

| Path | What it serves |
|---|---|
| `/uttar/` | The Landing Page. |
| `/uttar/app/` | The app. |
| `/uttar/api/*` | The Worker (`0002`). |
| `/uttar/notes/…` | The Chapter Notes files (`0003`). |

- On the Worker's own `workers.dev` address, `/` redirects to `/uttar/`.
- Vite's `base` is `/uttar/app/`, Astro's `base` is `/uttar/`, and the service worker's scope is `/uttar/app/`.

## The shared domain (later)

With Cloudflare route patterns on the domain's zone, `abc.com/uttar/*` goes to Uttar's Worker and `abc.com/prashna/*` to Prashna's. Uttar needs no code change, only the routes and its `TURNSTILE_HOSTNAMES`. Prashna will need its own ticket to move from `/` and `/app/` to `/prashna/` and `/prashna/app/`.

## Consequences

- A new domain is a new browser origin: installed apps and saved work don't carry over from the `workers.dev` address, the same as when Prashna left GitHub Pages.
- The shared domain itself and its home page are out of scope for the rebuild.
