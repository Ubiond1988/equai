import test from "node:test";
import assert from "node:assert/strict";
import { extractFirstUrl, extractUrlCandidate, extractPageText, fetchWebPage, validatePublicWebUrl } from "../web-browse.js";

test("accepts public HTTPS websites", () => {
  assert.equal(validatePublicWebUrl("https://www.wikipedia.org/path").hostname, "www.wikipedia.org");
});

test("rejects localhost, IP literals, credentials and non-web protocols", () => {
  for (const value of [
    "http://localhost", "http://127.0.0.1", "http://192.168.1.1",
    "http://169.254.169.254/latest/meta-data", "https://user:pass@example.com",
    "file:///etc/passwd", "http://service.internal"
  ]) assert.throws(() => validatePublicWebUrl(value));
});

test("detects a syntactically valid URL even when policy later blocks the hostname", () => {
  const candidate = extractUrlCandidate("Apri https://example.invalid/pagina-test");
  assert.equal(candidate, "https://example.invalid/pagina-test");
  assert.equal(extractFirstUrl("Apri https://example.invalid/pagina-test"), "");
  assert.throws(() => validatePublicWebUrl(candidate), error => error.code === "url_not_allowed");
});

test("extracts a URL from a user request, trims punctuation and ignores unsafe targets", () => {
  assert.equal(extractFirstUrl("Leggi https://www.wikipedia.org e riassumi"), "https://www.wikipedia.org/");
  assert.equal(extractFirstUrl("Leggi https://www.wikipedia.org."), "https://www.wikipedia.org/");
  assert.equal(extractFirstUrl("Apri http://127.0.0.1"), "");
});

test("extracts readable text and removes scripts and navigation elements", () => {
  const page = extractPageText("<html><title>Pagina di prova</title><body><nav>Menu</nav><h1>Ciao</h1><p>Testo utile</p><script>segreto()</script></body></html>");
  assert.equal(page.title, "Pagina di prova");
  assert.match(page.text, /Ciao/);
  assert.match(page.text, /Testo utile/);
  assert.doesNotMatch(page.text, /Menu|segreto/);
});

test("reads HTML pages larger than the previous 1 MB limit within the new bounded limit", async () => {
  const originalFetch = globalThis.fetch;
  const usefulText = "Contenuto leggibile oltre il vecchio limite. ";
  const html = "<html><head><title>Pagina lunga</title></head><body><main><h1>" +
    usefulText + "</h1><p>" + "testo utile ".repeat(100000) +
    "</p></main></body></html>";
  const byteLength = new TextEncoder().encode(html).byteLength;
  assert.ok(byteLength > 1_000_000 && byteLength < 4 * 1024 * 1024);
  globalThis.fetch = async () => new Response(html, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "content-length": String(byteLength)
    }
  });
  try {
    const page = await fetchWebPage("https://public.example.com/long");
    assert.equal(page.title, "Pagina lunga");
    assert.match(page.text, /Contenuto leggibile oltre il vecchio limite/);
    assert.ok(page.text.length <= 12000);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("rejects HTML pages exceeding the hard 4 MiB stream limit", async () => {
  const originalFetch = globalThis.fetch;
  const html = "<html><body>" + "x".repeat(4 * 1024 * 1024 + 128) + "</body></html>";
  globalThis.fetch = async () => new Response(html, {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8" }
  });
  try {
    await assert.rejects(
      fetchWebPage("https://public.example.com/too-large"),
      error => error.code === "page_too_large"
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("does not follow a redirect to a loopback address", async () => {
  const originalFetch = globalThis.fetch;
  const requested = [];
  globalThis.fetch = async (url, options) => {
    requested.push({ url: String(url), redirect: options.redirect, headers: options.headers });
    return new Response(null, {
      status: 302,
      headers: { location: "http://127.0.0.1:8080/admin" }
    });
  };
  try {
    await assert.rejects(
      fetchWebPage("https://public.example.com/start"),
      error => error.code === "url_not_allowed"
    );
    assert.equal(requested.length, 1, "the private redirect destination must never be fetched");
    assert.equal(requested[0].redirect, "manual");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("revalidates each redirect and follows a safe public redirect", async () => {
  const originalFetch = globalThis.fetch;
  const requested = [];
  globalThis.fetch = async (url, options) => {
    requested.push({ url: String(url), redirect: options.redirect, headers: options.headers });
    if (requested.length === 1) {
      return new Response(null, {
        status: 302,
        headers: { location: "/final" }
      });
    }
    return new Response("<html><title>Finale</title><body><p>Contenuto pubblico</p></body></html>", {
      status: 200,
      headers: { "content-type": "text/html; charset=utf-8" }
    });
  };
  try {
    const page = await fetchWebPage("https://public.example.com/start");
    assert.equal(requested.length, 2);
    assert.ok(requested.every(item => item.redirect === "manual"));
    assert.ok(requested.every(item => item.headers["Cache-Control"] === "no-cache, no-store, max-age=0"));
    assert.equal(page.url, "https://public.example.com/final");
    assert.ok(Number.isFinite(Date.parse(page.fetched_at)));
    assert.match(page.text, /Contenuto pubblico/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("stops after the configured redirect limit", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return new Response(null, {
      status: 302,
      headers: { location: `https://public.example.com/step-${calls}` }
    });
  };
  try {
    await assert.rejects(
      fetchWebPage("https://public.example.com/start"),
      error => error.code === "redirect_limit"
    );
    assert.equal(calls, 4, "initial request plus at most three redirects");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
