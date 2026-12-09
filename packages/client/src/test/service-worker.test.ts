import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

function worker() {
  const listeners: Record<string, (event: any) => void> = {};
  const fetch = vi.fn().mockResolvedValue(new Response("ok", { headers: { "content-type": "text/html" } }));
  const put = vi.fn().mockResolvedValue(undefined);
  const caches = { open: vi.fn().mockResolvedValue({ put, match: vi.fn().mockResolvedValue(undefined), add: vi.fn() }), match: vi.fn(), keys: vi.fn().mockResolvedValue(["api-emp-lms-v1", "static-emp-lms-v2", "another-app-cache"]), delete: vi.fn().mockResolvedValue(true) };
  runInNewContext(readFileSync(resolve(process.cwd(), "public/sw.js"), "utf8"), {
    self: { location: { origin: "https://lms.example" }, addEventListener: (name: string, fn: any) => { listeners[name] = fn; }, clients: { claim: vi.fn() }, skipWaiting: vi.fn() },
    caches, fetch, URL, Response,
  });
  return { listeners, caches, put, fetch };
}

describe("app-shell-only offline policy", () => {
  it.each(["/api/v1/courses", "/api/v1/enrollments", "/uploads/lesson.svg", "https://external.example/image.png"])("never intercepts private or external resource %s", (path) => {
    const { listeners, caches } = worker(); const respondWith = vi.fn();
    listeners.fetch({ request: { method: "GET", url: new URL(path, "https://lms.example").href, destination: "image" }, respondWith });
    expect(respondWith).not.toHaveBeenCalled(); expect(caches.open).not.toHaveBeenCalled();
  });
  it("caches only public build assets", async () => {
    const { listeners, caches } = worker(); const respondWith = vi.fn();
    listeners.fetch({ request: { method: "GET", url: "https://lms.example/assets/app-12345678.js", headers: new Headers() }, respondWith });
    await respondWith.mock.calls[0][0];
    expect(caches.open).toHaveBeenCalledWith("static-emp-lms-v3");
  });
  it("stores navigation shells without retaining SSO query tokens", async () => {
    const { listeners, put } = worker(); const respondWith = vi.fn();
    listeners.fetch({ request: { method: "GET", mode: "navigate", url: "https://lms.example/dashboard?sso_token=secret", headers: new Headers() }, respondWith });
    await respondWith.mock.calls[0][0];
    expect(put).toHaveBeenCalledWith("/index.html", expect.anything());
  });
  it("purges old private API caches without deleting another app's caches", async () => {
    const { listeners, caches } = worker(); let work: Promise<unknown> | undefined;
    listeners.activate({ waitUntil: (promise: Promise<unknown>) => { work = promise; } });
    await work;
    expect(caches.delete).toHaveBeenCalledWith("api-emp-lms-v1");
    expect(caches.delete).not.toHaveBeenCalledWith("another-app-cache");
  });
});
