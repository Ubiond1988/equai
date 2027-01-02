import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runWebSmokeChecks } from "./web-smoke.mjs";

const entrypointHtml = await readFile(new URL("./index.html", import.meta.url), "utf8");

test("static Pages root entrypoint redirects to the published mobile app", () => {
  assert.match(entrypointHtml, /name="equai-entrypoint" content="mobile-preview"/);
  assert.match(entrypointHtml, /http-equiv="refresh" content="0; url=\.\/preview\/mobile\/index\.html"/);
  assert.match(entrypointHtml, /href="\.\/preview\/mobile\/index\.html"/);
});

test("PR mode does not request unpublished GitHub Pages assets", async () => {
  const requested = [];
  const siteOrigin = "https://pages.example";
  const fakeFetch = async (url) => {
    requested.push(String(url));
    const pathname = new URL(url).pathname;
    const payload = pathname.endsWith("/health")
      ? { ok: true, service: "EquaAI Gateway", mode: "demo" }
      : pathname.endsWith("/v1/models")
        ? { equai: { ready: true, default_model_available: true }, data: [{ id: "@cf/openai/gpt-oss-20b" }] }
        : { ready: true, selection: "automatic", providers: [{ provider: "cloudflare-workers-ai" }] };
    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": siteOrigin
      }
    });
  };

  const result = await runWebSmokeChecks({
    siteBaseUrl: siteOrigin + "/equai/",
    gatewayUrl: "https://gateway.example",
    fetchImpl: fakeFetch,
    checkRootEntrypoint: false,
    checkDeployedSite: false
  });

  assert.deepEqual(result.map((item) => item.name), [
    "Gateway /health",
    "Gateway /v1/models",
    "Gateway /v1/providers"
  ]);
  assert.ok(result.every((item) => item.ok));
  assert.ok(requested.length === 3 && requested.every((url) => url.startsWith("https://gateway.example/")));
});

const verifyPublishedSite = ["workflow_run", "workflow_dispatch"].includes(process.env.GITHUB_EVENT_NAME);
const checks = await runWebSmokeChecks({
  checkRootEntrypoint: verifyPublishedSite,
  checkDeployedSite: verifyPublishedSite
});

for (const check of checks) {
  test("live web smoke: " + check.name, () => {
    assert.equal(
      check.ok,
      true,
      check.name + " failed: " + check.detail + (check.url ? " · " + check.url : "")
    );
  });
}

const gateway = "https://equai-mobile-gateway.ubiond1988.workers.dev";
const siteOrigin = "https://ubiond1988.github.io";

test("live web smoke: Gateway blocks unapproved browser origins", async () => {
  const response = await fetch(gateway + "/health", {
    headers: { Origin: "https://unapproved-equai-test.example" },
    cache: "no-store"
  });
  assert.equal(response.status, 403);
});

test("live web smoke: Gateway allows the approved web origin", async () => {
  const response = await fetch(gateway + "/health", {
    headers: { Origin: siteOrigin },
    cache: "no-store"
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("access-control-allow-origin"), siteOrigin);
});

test("live web smoke: Gateway answers CORS preflight without running AI", async () => {
  const response = await fetch(gateway + "/v1/chat/completions", {
    method: "OPTIONS",
    headers: {
      Origin: siteOrigin,
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "content-type,authorization"
    },
    cache: "no-store"
  });
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("access-control-allow-origin"), siteOrigin);
  assert.match(response.headers.get("access-control-allow-methods") || "", /POST/);
  assert.match(response.headers.get("access-control-allow-headers") || "", /Content-Type/i);
});
