import test from "node:test";
import assert from "node:assert/strict";
import { parseInlineMarkdown } from "./markdown.mjs";

test("parses bold, italic and inline code as typed tokens", () => {
  assert.deepEqual(parseInlineMarkdown("Modello **GPT-OSS** su \x60Workers AI\x60, _demo_ e __pubblica__."), [
    { type: "text", text: "Modello " },
    { type: "strong", text: "GPT-OSS" },
    { type: "text", text: " su " },
    { type: "code", text: "Workers AI" },
    { type: "text", text: ", " },
    { type: "em", text: "demo" },
    { type: "text", text: " e " },
    { type: "strong", text: "pubblica" },
    { type: "text", text: "." }
  ]);
});

test("preserves line breaks and unformatted text", () => {
  assert.deepEqual(parseInlineMarkdown("Prima riga\nSeconda riga"), [
    { type: "text", text: "Prima riga\nSeconda riga" }
  ]);
});

test("keeps HTML-looking content as plain text", () => {
  assert.deepEqual(parseInlineMarkdown("<img src=x onerror=alert(1)> **testo**"), [
    { type: "text", text: "<img src=x onerror=alert(1)> " },
    { type: "strong", text: "testo" }
  ]);
});

test("leaves unmatched Markdown delimiters untouched", () => {
  assert.deepEqual(parseInlineMarkdown("Un *asterisco non chiuso e \x60codice"), [
    { type: "text", text: "Un *asterisco non chiuso e \x60codice" }
  ]);
});

test("returns no tokens for an empty message", () => {
  assert.deepEqual(parseInlineMarkdown(""), []);
});
