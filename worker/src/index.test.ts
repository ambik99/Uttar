import { describe, expect, it } from "vitest";
import worker, { type Env } from "./index.ts";

// Stands in for Cloudflare's static files: answers every request with the path asked for.
const env = {
  ASSETS: { fetch: async (input: RequestInfo | URL) => new Response(`asset ${new URL(String(input instanceof Request ? input.url : input)).pathname}`) } as unknown as Fetcher,
  // The paper route only reaches the limits after reading the request.
  LIMITS: { idFromName: () => ({}), get: () => ({}) } as unknown as Env["LIMITS"],
} as Env;

const fetchPath = (path: string) => worker.fetch(new Request(`https://uttar.example${path}`), env);

describe("the Worker", () => {
  it("redirects the site root to the Landing Page at /uttar/", async () => {
    const res = await fetchPath("/");
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("https://uttar.example/uttar/");
  });

  it("answers the health check", async () => {
    const res = await fetchPath("/uttar/api/health");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/json");
    expect(await res.json()).toEqual({ ok: true });
  });

  it("answers unknown API paths with a JSON 404", async () => {
    const res = await fetchPath("/uttar/api/nothing-here");
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ ok: false, error: "Not found" });
  });

  it("routes /uttar/api/paper to the AI Practice Paper endpoint", async () => {
    const res = await fetchPath("/uttar/api/paper");
    expect(res.status).toBe(405);
    expect(await res.json()).toMatchObject({ ok: false, error: "bad-request" });
  });

  it("leaves every other path to the static files", async () => {
    const res = await fetchPath("/uttar/app/");
    expect(await res.text()).toBe("asset /uttar/app/");
  });
});
