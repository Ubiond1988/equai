import test from "node:test";
import assert from "node:assert/strict";
import {
  buildLocalWebSearchInstructions,
  describeLocalWebSearchOutcome,
  formatLocalWebSearchMetadata,
  formatLocalWebSearchStatus
} from "./web-search-outcome.mjs";

const result = (id, pageRead = false) => ({
  title: "Risultato " + id,
  url: "https://example.org/" + id,
  snippet: "Estratto " + id,
  page_read: pageRead
});

test("zero usable results are never described as completed research or read pages", () => {
  const outcome = describeLocalWebSearchOutcome({
    provider: "Motori disponibili, nessun risultato",
    providers_tried: ["DuckDuckGo", "Bing"],
    results: [],
    count: 0,
    search_status: "no_results",
    provider_status: "responded",
    page_read: false
  });
  assert.equal(outcome.status, "no-results");
  assert.equal(outcome.resultCount, 0);
  assert.equal(outcome.pagesRead, 0);
  assert.equal(outcome.providerLabel, "DuckDuckGo + Bing");
  assert.match(formatLocalWebSearchMetadata("news", outcome), /nessun risultato/);
  assert.doesNotMatch(formatLocalWebSearchStatus("news", outcome), /ricerca autorizzata completata/i);
  assert.match(formatLocalWebSearchStatus("news", outcome), /Non sono state lette pagine web/);
});

test("provider outage and HTTP errors are distinguished from an empty successful search", () => {
  const unavailable = describeLocalWebSearchOutcome({
    error: { code: "web_search_unavailable" },
    providers_tried: ["DuckDuckGo", "Bing"],
    results: []
  }, 502);
  assert.equal(unavailable.status, "unavailable");
  assert.match(formatLocalWebSearchMetadata("web", unavailable), /non disponibile/);
  assert.match(buildLocalWebSearchInstructions("web", unavailable), /non ha completato/);

  const blocked = describeLocalWebSearchOutcome({
    error: { code: "sensitive_search_query" },
    results: []
  }, 400);
  assert.equal(blocked.status, "blocked");
  assert.match(formatLocalWebSearchMetadata("web", blocked), /bloccata dai controlli privacy/);
  assert.match(buildLocalWebSearchInstructions("web", blocked), /prima dell'inoltro/);
});

test("unread search snippets are not represented as full-page reads", () => {
  const outcome = describeLocalWebSearchOutcome({
    providers: ["DuckDuckGo"],
    providers_tried: ["DuckDuckGo", "Bing"],
    results: [result("a"), result("b")]
  });
  assert.equal(outcome.status, "results-unread");
  assert.equal(outcome.resultCount, 2);
  assert.equal(outcome.pagesRead, 0);
  assert.match(formatLocalWebSearchStatus("web", outcome), /nessuna pagina completa letta/);
  assert.match(buildLocalWebSearchInstructions("web", outcome), /page_read=false/);
});

test("partially read results report exact page-read counts", () => {
  const outcome = describeLocalWebSearchOutcome({
    providers: ["Google News"],
    providers_tried: ["Google News", "Bing News"],
    results: [result("a", true), result("b", false), result("c", true)]
  });
  assert.equal(outcome.status, "partial-pages-read");
  assert.equal(outcome.resultCount, 3);
  assert.equal(outcome.pagesRead, 2);
  assert.match(formatLocalWebSearchMetadata("news", outcome), /2\/3 pagine complete lette/);
  assert.match(formatLocalWebSearchStatus("news", outcome), /2 pagine lette/);
});

test("all successfully read pages report a full-read state", () => {
  const outcome = describeLocalWebSearchOutcome({
    provider: "DuckDuckGo",
    results: [result("a", true), result("b", true)]
  });
  assert.equal(outcome.status, "pages-read");
  assert.equal(outcome.pagesRead, 2);
  assert.match(formatLocalWebSearchStatus("web", outcome), /2 pagine lette/);
});

test("server count and status cannot override the actual usable result records", () => {
  const inconsistent = describeLocalWebSearchOutcome({
    count: 99,
    search_status: "results_found",
    results: [result("only-one")]
  });
  assert.equal(inconsistent.resultCount, 1);
  assert.equal(inconsistent.status, "results-unread");

  const falsePositive = describeLocalWebSearchOutcome({
    count: 3,
    search_status: "results_found",
    results: []
  });
  assert.equal(falsePositive.resultCount, 0);
  assert.equal(falsePositive.status, "no-results");
});

test("invalid URLs, credentials, malformed values and duplicate URLs are excluded", () => {
  const outcome = describeLocalWebSearchOutcome({
    providers_tried: ["DuckDuckGo"],
    results: [
      null,
      "not-an-object",
      { title: "No URL" },
      { title: "Private", url: "https://user:pass@example.org/" },
      { title: "Script", url: "javascript:alert(1)" },
      result("valid"),
      { ...result("duplicate"), url: "https://example.org/valid" }
    ]
  });
  assert.equal(outcome.resultCount, 1);
  assert.equal(outcome.results[0].title, "Risultato valid");
});

test("stress: a noisy 2,500-entry payload is bounded, deduplicated and internally consistent", () => {
  const payload = [];
  for (let index = 0; index < 2500; index += 1) {
    payload.push(index % 7 === 0
      ? null
      : result("stress-" + (index % 31), index % 3 === 0));
  }
  const outcome = describeLocalWebSearchOutcome({
    count: 2500,
    providers: ["DuckDuckGo", "Bing", "DuckDuckGo"],
    providers_tried: ["DuckDuckGo", "Bing", "DuckDuckGo"],
    results: payload
  });
  assert.equal(outcome.resultCount, 5, "the mobile client must cap prompt and UI input to five results");
  assert.equal(new Set(outcome.results.map(item => item.url)).size, 5);
  assert.equal(outcome.pagesRead, outcome.results.filter(item => item.page_read === true).length);
  assert.ok(outcome.pagesRead <= outcome.resultCount);
  assert.deepEqual(outcome.providers, ["DuckDuckGo", "Bing"]);
});
