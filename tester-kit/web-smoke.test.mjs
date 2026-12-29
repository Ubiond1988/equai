import test from "node:test";
import assert from "node:assert/strict";
import { runWebSmokeChecks } from "./web-smoke.mjs";

const checks = await runWebSmokeChecks();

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
