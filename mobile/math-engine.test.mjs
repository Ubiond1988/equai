import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateArithmeticPrompt,
  calculateArithmeticChatPrompt,
  evaluateArithmeticExpression
} from "./math-engine.mjs";

test("calculates large integer products exactly beyond Number.MAX_SAFE_INTEGER", () => {
  assert.equal(
    calculateArithmeticPrompt("Calcola 123456789 × 987654321").result,
    "121932631112635269"
  );
  assert.equal(
    calculateArithmeticPrompt("Calcola 999999999 × 999999999").result,
    "999999998000000001"
  );
});

test("supports Italian thousands separators and exact stress-test arithmetic", () => {
  assert.equal(
    calculateArithmeticPrompt("Calcola 98.765 × 4.321").result,
    "426763565"
  );
  assert.equal(
    calculateArithmeticPrompt("Calcola 4567 × 8912").result,
    "40701104"
  );
  assert.equal(
    calculateArithmeticPrompt("Calcola 4567 × 8913").result,
    "40705671"
  );
});

test("handles parentheses, operation precedence and multi-step arithmetic", () => {
  assert.equal(
    calculateArithmeticPrompt("Calcola (123456 + 789012) × 345").result,
    "314801460"
  );
  assert.equal(evaluateArithmeticExpression("12 * (3 + 2)"), "60");
  assert.equal(evaluateArithmeticExpression("10 / 4"), "2.5");
});

test("handles percentages with exact decimal and integer arithmetic", () => {
  assert.equal(calculateArithmeticPrompt("Calcola 25% di 840").result, "210");
  assert.equal(calculateArithmeticPrompt("Calcola 840 × 1,25 × 0,75").result, "787.5");
  assert.equal(calculateArithmeticPrompt("Calcola 120 euro con sconto del 25%"), null);
});

test("routes explicit multi-line calculator prompts with follow-up prose to exact local arithmetic", () => {
  const prompt = [
    "Calcola e mostra tutti i passaggi:",
    "",
    "((987654321 × 123456789) - (98765432 × 12345678)) ÷ 97",
    "",
    "Fornisci i prodotti, la sottrazione, il quoziente intero, il resto e il risultato decimale."
  ].join("\n");
  assert.equal(
    calculateArithmeticPrompt(prompt).result,
    "120713304891632373/97"
  );
});

test("keeps recurring decimal results exact as fractions", () => {
  assert.equal(calculateArithmeticPrompt("Calcola 1 / 3").result, "1/3");
});

test("rejects division by zero, ambiguous prose and unsafe expressions", () => {
  assert.equal(calculateArithmeticPrompt("Calcola 2 / 0"), null);
  assert.equal(calculateArithmeticPrompt("spiegami 2 + 2"), null);
  assert.equal(calculateArithmeticPrompt("2 ** 8"), null);
  assert.equal(calculateArithmeticPrompt("calcola 1 / (2 - 2)"), null);
  assert.equal(calculateArithmeticPrompt("calcola 2 + globalThis.process.exit()"), null);
});

test("enforces expression, number and parser bounds", () => {
  assert.equal(calculateArithmeticPrompt("calcola " + "9".repeat(513) + " * 9"), null);
  assert.equal(calculateArithmeticPrompt("calcola " + "(".repeat(30) + "1" + ")".repeat(30) + " + 1"), null);
  assert.equal(calculateArithmeticPrompt("calcola " + "1+".repeat(200) + "1"), null);
});

test("extracts exact arithmetic before a trailing natural-language instruction", () => {
  const result = calculateArithmeticChatPrompt("Calcola 4567 × 8912. Dammi solo il risultato esatto, senza approssimazioni.");
  assert.deepEqual(result, { expression: "4567 * 8912", result: "40701104" });
  assert.equal(calculateArithmeticChatPrompt("Calcola 120 euro con sconto del 25% e spiegami il procedimento"), null);
});

test("routes bare mobile arithmetic prompts through exact BigInt calculation", () => {
  const first = calculateArithmeticChatPrompt("((123456789012345 × 987654321) + (999999999999999 × 7777777)) / 12345");
  assert.deepEqual(first, {
    expression: "((123456789012345 * 987654321) + (999999999999999 * 7777777)) / 12345",
    result: "43236802708275951271656/4115"
  });

  const second = calculateArithmeticChatPrompt("(999999999999999 × 999999999999999) ÷ 3");
  assert.equal(second?.result, "333333333333332666666666666667");
});

test("supports exact 180-digit integer multiplication in chat", () => {
  const operand = "9".repeat(180);
  const result = calculateArithmeticChatPrompt(operand + " × " + operand);
  assert.equal(result?.result, (BigInt(operand) * BigInt(operand)).toString());
});

test("does not intercept natural-language messages containing numbers", () => {
  assert.equal(calculateArithmeticChatPrompt("Perché 2 + 2 fa 4? Spiegamelo"), null);
});

test("routes natural-language two-number product prompts with long operands through exact BigInt", () => {
  const first = "1234567890".repeat(24);
  const second = "9876543210".repeat(23);
  const prompt = [
    "Calcola esattamente il prodotto dei seguenti",
    "due numeri.",
    "",
    first,
    "",
    "×",
    "",
    second,
    "",
    "Restituisci esclusivamente il risultato intero,",
    "senza arrotondamenti o notazione scientifica."
  ].join("\n");
  assert.equal(
    calculateArithmeticChatPrompt(prompt)?.result,
    (BigInt(first) * BigInt(second)).toString()
  );
});

test("does not intercept ambiguous word problems as two-number products", () => {
  assert.equal(
    calculateArithmeticChatPrompt("Calcola il prodotto dei due numeri: 12 e 34, poi spiegami"),
    null
  );
});

test("routes mobile stress-test expressions followed by a separate instruction line", () => {
  const prompt = [
    "12345678901234567890 × 98765432109876543210",
    "",
    "Restituisci esclusivamente il risultato intero."
  ].join("\n");
  assert.deepEqual(calculateArithmeticChatPrompt(prompt), {
    expression: "12345678901234567890 * 98765432109876543210",
    result: "1219326311370217952237463801111263526900"
  });
});

test("handles 180-digit operands, signed values, zero and 360-digit products exactly", () => {
  const operand = "9".repeat(180);
  assert.equal(
    calculateArithmeticChatPrompt(operand + " × " + operand)?.result,
    (BigInt(operand) * BigInt(operand)).toString()
  );
  assert.equal(calculateArithmeticChatPrompt("-123456789 × 987654321")?.result, "-121932631112635269");
  assert.equal(calculateArithmeticChatPrompt("0 × " + operand)?.result, "0");
});

test("does not extract an arithmetic-looking line from an ordinary word problem", () => {
  assert.equal(
    calculateArithmeticChatPrompt("Spiegami perché 2 + 2 fa 4.\nNon usare la calcolatrice."),
    null
  );
});


test("routes explicit exactness-prefix multiplication prompts with trailing instructions through BigInt", () => {
  const first = "1234567890123456789012345678901234567890";
  const second = "9876543210987654321098765432109876543210";
  const prompt = [
    "Calcola esattamente:",
    first + " × " + second + ". Restituisci esclusivamente il risultato intero, senza arrotondamenti, separatori o notazione scientifica."
  ].join("\n");

  assert.deepEqual(calculateArithmeticChatPrompt(prompt), {
    expression: first + " * " + second,
    result: "12193263113702179522618503273386678859448712086533622923332237463801111263526900"
  });
});


test("exactness-prefixed requests fail closed when input exceeds limits or syntax is unsupported", () => {
  const oversizedOperand = "9".repeat(513);
  assert.deepEqual(
    calculateArithmeticChatPrompt("Calcola esattamente: " + oversizedOperand + " × 2"),
    { error: "unsupported_exact_calculation" }
  );
  assert.deepEqual(
    calculateArithmeticChatPrompt("Calcola esattamente: 2 ^ 10"),
    { error: "unsupported_exact_calculation" }
  );
  assert.deepEqual(
    calculateArithmeticChatPrompt("Calcola esattamente: " + "1 + 1 " + "x".repeat(2100)),
    { error: "unsupported_exact_calculation" }
  );
});

test("exactness-prefixed calculation supports the full 180-digit operand boundary", () => {
  const operand = "9".repeat(180);
  assert.deepEqual(
    calculateArithmeticChatPrompt("Calcola esattamente: " + operand + " × " + operand + ". Restituisci solo il risultato intero."),
    {
      expression: operand + " * " + operand,
      result: (BigInt(operand) * BigInt(operand)).toString()
    }
  );
});


test("routes hard-wrapped long operands with an exact-output instruction through BigInt", () => {
  const first = "1234567890".repeat(24);
  const second = "9876543210".repeat(23);
  const prompt = [
    first.slice(0, 120),
    first.slice(120) + " × " + second.slice(0, 120),
    second.slice(120),
    "",
    "Restituisci esclusivamente il risultato intero, senza arrotondamenti o notazione scientifica."
  ].join("\n");

  assert.deepEqual(calculateArithmeticChatPrompt(prompt), {
    expression: first + " * " + second,
    result: (BigInt(first) * BigInt(second)).toString()
  });
});

test("fails closed for unsupported expressions that explicitly demand an exact integer result", () => {
  assert.deepEqual(
    calculateArithmeticChatPrompt("2 ^ 10\nRestituisci esclusivamente il risultato intero, senza arrotondamenti o notazione scientifica."),
    { error: "unsupported_exact_calculation" }
  );
});

test("supports exact 512-digit integer multiplication at the configured boundary", () => {
  const operand = "9".repeat(512);
  assert.deepEqual(
    calculateArithmeticChatPrompt("Calcola esattamente: " + operand + " × " + operand + ". Restituisci solo il risultato intero."),
    {
      expression: operand + " * " + operand,
      result: (BigInt(operand) * BigInt(operand)).toString()
    }
  );
});


test("routes exact 40-digit multiplication when the operator is isolated on its own line", () => {
  const first = "1234567890123456789012345678901234567890";
  const second = "9876543210987654321098765432109876543210";
  const prompt = [
    "Calcola esattamente:",
    "",
    first,
    "×",
    second,
    "",
    "Restituisci esclusivamente il risultato intero, senza arrotondamenti o notazione scientifica."
  ].join("\\n");
  assert.deepEqual(calculateArithmeticChatPrompt(prompt), {
    expression: first + " * " + second,
    result: (BigInt(first) * BigInt(second)).toString()
  });
});

test("supports hard-wrapped 512-digit exact operands within the configured input boundary", () => {
  const first = "9".repeat(512);
  const second = "8".repeat(512);
  const prompt = [
    "Calcola esattamente:",
    first.slice(0, 256),
    first.slice(256) + " × " + second.slice(0, 256),
    second.slice(256),
    "Restituisci esclusivamente il risultato intero."
  ].join("\\n");
  assert.deepEqual(calculateArithmeticChatPrompt(prompt), {
    expression: first + " * " + second,
    result: (BigInt(first) * BigInt(second)).toString()
  });
});

test("fails closed for exact requests above 512 digits without remote fallback", () => {
  const oversized = "9".repeat(513);
  assert.deepEqual(
    calculateArithmeticChatPrompt("Calcola esattamente: " + oversized + " × 2"),
    { error: "unsupported_exact_calculation" }
  );
  assert.deepEqual(
    calculateArithmeticChatPrompt("Calcola esattamente: " + "9".repeat(512) + " ^ 2"),
    { error: "unsupported_exact_calculation" }
  );
});

test("keeps exact signed, zero and fractional arithmetic stable after BigInt stress cases", () => {
  assert.equal(calculateArithmeticChatPrompt("-999999999999999999 × 0")?.result, "0");
  assert.equal(calculateArithmeticChatPrompt("-999999999999999999 × 9")?.result, "-8999999999999999991");
  assert.equal(calculateArithmeticChatPrompt("Calcola esattamente: 1 / 8")?.result, "0.125");
  assert.equal(calculateArithmeticChatPrompt("Calcola esattamente: 2 / 3")?.result, "2/3");
});
