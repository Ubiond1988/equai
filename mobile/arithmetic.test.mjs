import test from "node:test";
import assert from "node:assert/strict";
import { calculateArithmeticRequest } from "./arithmetic.mjs";

test("calcola esattamente il prodotto dello screenshot", () => {
  assert.deepEqual(calculateArithmeticRequest("Calcola 4567 × 8912. Dammi solo il risultato esatto."), {
    expression: "4567 × 8912",
    result: "40690704"
  });
});

test("gestisce precedenza e parentesi", () => {
  assert.equal(calculateArithmeticRequest("Quanto fa 2 + 3 * 4?")?.result, "14");
  assert.equal(calculateArithmeticRequest("Calcola (2 + 3) * 4")?.result, "20");
});

test("gestisce decimali italiani e divisioni esatte", () => {
  assert.equal(calculateArithmeticRequest("Calcola 1,5 × 2")?.result, "3");
  assert.equal(calculateArithmeticRequest("Calcola 7 / 2")?.result, "3.5");
});

test("rappresenta le frazioni periodiche in forma esatta", () => {
  assert.equal(calculateArithmeticRequest("Calcola 1 / 3")?.result, "1/3");
});

test("gestisce numeri grandi senza perdita di precisione", () => {
  assert.equal(calculateArithmeticRequest("12345678901234567890 * 9")?.result, "111111110111111111010");
});

test("rifiuta divisione per zero e testo senza espressioni", () => {
  assert.equal(calculateArithmeticRequest("Calcola 5 / 0"), null);
  assert.equal(calculateArithmeticRequest("Ciao, come stai?"), null);
});
