// Uttar's Cloudflare Worker. Cloudflare serves the static site (dist/) itself;
// only /uttar/api/* and the site root reach this code (run_worker_first in
// wrangler.jsonc). Everything lives under /uttar/ (docs/adr/0004).

export interface Env {
  ASSETS: Fetcher;
}

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/") {
      return Response.redirect(new URL("/uttar/", url).toString(), 302);
    }
    if (url.pathname === "/uttar/api/health") {
      return json({ ok: true });
    }
    if (url.pathname === "/uttar/api" || url.pathname.startsWith("/uttar/api/")) {
      return json({ ok: false, error: "Not found" }, 404);
    }
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}
