import test from "node:test";
import assert from "node:assert/strict";
import { extractFirstUrl, extractPageText, validatePublicWebUrl } from "../web-browse.js";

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
