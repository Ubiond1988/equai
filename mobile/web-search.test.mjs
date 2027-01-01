import test from "node:test";
import assert from "node:assert/strict";
import {
  extractLocalWebSearchQuery,
  getLocalWebSearchType,
  isLocalWebSearchRequest
} from "./web-search.mjs";

test("extracts the topic and news intent from the reported POCO test prompt", () => {
  const prompt = "Dimmi le ultime tre notizie sull'intelligenza artificiale. Prima verifica la ricerca web. Non attivare il cloud AI.";
  assert.equal(isLocalWebSearchRequest(prompt), true);
  assert.equal(getLocalWebSearchType(prompt), "news");
  assert.equal(extractLocalWebSearchQuery(prompt), "intelligenza artificiale");
});

test("extracts ordinary web-search topics without classifying them as news", () => {
  const prompt = "Cerca sul web la documentazione di llama.cpp. Non attivare il cloud AI.";
  assert.equal(isLocalWebSearchRequest(prompt), true);
  assert.equal(getLocalWebSearchType(prompt), "web");
  assert.equal(extractLocalWebSearchQuery(prompt), "la documentazione di llama.cpp");
});

test("does not turn a standalone cloud/privacy instruction into a search topic", () => {
  assert.equal(extractLocalWebSearchQuery("Non attivare il cloud AI."), "");
});
