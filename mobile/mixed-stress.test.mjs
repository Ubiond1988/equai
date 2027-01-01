import test from "node:test";
import assert from "node:assert/strict";
import { EquaAICore } from "./core.mjs";
import { isLocalWebSearchRequest } from "./web-search.mjs";

const core = new EquaAICore({ getElement: () => null });

test("mixed intent routing separates math, code, privacy, planning and device questions", () => {
  const cases = [
    ["Calcola 4567 × 8912", "math"],
    ["Analizza questo bug JavaScript nella funzione reduce", "coding"],
    ["Quali rischi di privacy comporta inviare dati al cloud senza consenso?", "privacy-security"],
    ["Prepara una roadmap per implementare il progetto", "project-planning"],
    ["Il sensore NFC e il Bluetooth non funzionano su Android", "hardware"],
    ["Aumenta la dimensione del testo per l'accessibilità", "accessibility"],
    ["Traduci questa frase in inglese", "translation"],
    ["Cerca le ultime notizie sull'intelligenza artificiale", "web-search"]
  ];

  for (const [prompt, expected] of cases) {
    assert.equal(core.classify(prompt), expected, prompt);
  }
});

test("local-only test instructions are not classified as web research", () => {
  const prompts = [
    "Modalità esclusivamente locale. Nessuna ricerca web; non interrogare motori esterni.",
    "Non effettuare ricerche web o chiamate cloud.",
    "Ricerca web non attiva in modalità locale."
  ];

  for (const prompt of prompts) {
    assert.equal(isLocalWebSearchRequest(prompt), false, prompt);
    assert.notEqual(core.classify(prompt), "web-search", prompt);
  }
});

test("local math commands are answered by the deterministic engine without an AI round trip", () => {
  const cases = [
    ["Calcola 123456789 × 987654321", "Il risultato è 121932631112635269."],
    ["Calcola 25% di 840", "Il risultato è 210."],
    ["Calcola (123456 + 789012) × 345", "Il risultato è 314801460."]
  ];

  for (const [prompt, expected] of cases) {
    const result = core.executeLocalCommand(prompt);
    assert.equal(result.handled, true);
    assert.equal(result.action, "localCalculation");
    assert.equal(result.message, expected);
  }
});

test("ambiguous multi-topic requests are not intercepted as calculator commands", () => {
  assert.equal(
    core.executeLocalCommand("Calcola 25% di 840 e spiega la differenza tra aumento e sconto."),
    null
  );
});
