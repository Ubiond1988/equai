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

test("explicit local-only stress-test instructions never trigger external search", () => {
  const prompts = [
    "Modalità esclusivamente locale. Nessuna ricerca web, non interrogare motori esterni e non utilizzare servizi cloud.",
    "Non effettuare ricerche web, non interrogare motori esterni e non utilizzare servizi cloud.",
    "Ricerca web non attiva in modalità locale.",
    "Calcola 4567 × 8912. Dichiara che non hai effettuato ricerche web."
  ];

  for (const prompt of prompts) {
    assert.equal(isLocalWebSearchRequest(prompt), false, prompt);
    assert.equal(extractLocalWebSearchQuery(prompt), "", prompt);
  }
});

test("an explicit web-search opt-out overrides incidental affirmative search wording", () => {
  const prompt = "Cerca le ultime notizie sull'IA, ma non effettuare ricerche web: è soltanto un test locale.";
  assert.equal(isLocalWebSearchRequest(prompt), false);
  assert.equal(extractLocalWebSearchQuery(prompt), "");
});

test("mentions of web search without an affirmative search request are not enough", () => {
  assert.equal(isLocalWebSearchRequest("Il test verifica che la ricerca web non sia attiva."), false);
  assert.equal(isLocalWebSearchRequest("Non ho usato Internet né consultato fonti esterne."), false);
});
