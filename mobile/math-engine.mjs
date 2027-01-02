const MAX_EXPRESSION_LENGTH = 1200;
const MAX_TOKENS = 160;
const MAX_OPERATIONS = 100;
const MAX_DEPTH = 24;
const MAX_NUMBER_DIGITS = 512;
const MAX_RESULT_DIGITS = 1024;
const MAX_DECIMAL_PLACES = 100;

function gcd(left, right) {
  let a = left < 0n ? -left : left;
  let b = right < 0n ? -right : right;
  while (b !== 0n) {
    const next = a % b;
    a = b;
    b = next;
  }
  return a || 1n;
}

function rational(numerator, denominator = 1n) {
  if (denominator === 0n) throw new Error("division_by_zero");
  let n = numerator;
  let d = denominator;
  if (d < 0n) {
    n = -n;
    d = -d;
  }
  const divisor = gcd(n, d);
  n /= divisor;
  d /= divisor;
  if (n.toString().length > MAX_RESULT_DIGITS || d.toString().length > MAX_RESULT_DIGITS) {
    throw new Error("numeric_limit");
  }
  return { n, d };
}

function add(left, right) {
  return rational(left.n * right.d + right.n * left.d, left.d * right.d);
}

function subtract(left, right) {
  return rational(left.n * right.d - right.n * left.d, left.d * right.d);
}

function multiply(left, right) {
  // Cross-cancel first to keep intermediate BigInts bounded.
  const a = gcd(left.n, right.d);
  const b = gcd(right.n, left.d);
  return rational((left.n / a) * (right.n / b), (left.d / b) * (right.d / a));
}

function divide(left, right) {
  if (right.n === 0n) throw new Error("division_by_zero");
  return multiply(left, rational(right.d, right.n));
}

function parseLocalizedNumber(token) {
  if (!token || token.length > MAX_NUMBER_DIGITS + 16) throw new Error("invalid_number");
  let normalized = token;

  if (token.includes(".") && token.includes(",")) {
    if (!/^\d{1,3}(?:\.\d{3})+,\d+$/.test(token)) throw new Error("invalid_number");
    normalized = token.replace(/\./g, "").replace(",", ".");
  } else if (token.includes(",")) {
    if (!/^\d+,\d+$/.test(token)) throw new Error("invalid_number");
    normalized = token.replace(",", ".");
  } else if (token.includes(".")) {
    const isItalianGrouping = /^[1-9]\d{0,2}(?:\.\d{3})+$/.test(token);
    if (isItalianGrouping) normalized = token.replace(/\./g, "");
    else if (!/^\d+\.\d+$/.test(token)) throw new Error("invalid_number");
  }

  const [whole, fraction = ""] = normalized.split(".");
  if (!whole || !/^\d+$/.test(whole) || (fraction && !/^\d+$/.test(fraction))) {
    throw new Error("invalid_number");
  }
  if (whole.length + fraction.length > MAX_NUMBER_DIGITS || fraction.length > MAX_DECIMAL_PLACES) {
    throw new Error("numeric_limit");
  }
  const denominator = 10n ** BigInt(fraction.length);
  const numerator = BigInt(whole + fraction);
  return rational(numerator, denominator);
}

function tokenize(expression) {
  const tokens = [];
  let index = 0;
  while (index < expression.length) {
    const character = expression[index];
    if (/\s/.test(character)) {
      index += 1;
      continue;
    }
    if (/\d/.test(character)) {
      let end = index + 1;
      while (end < expression.length && /[\d.,]/.test(expression[end])) end += 1;
      const raw = expression.slice(index, end);
      tokens.push({ type: "number", value: parseLocalizedNumber(raw) });
      index = end;
    } else if ("+-*/()%".includes(character)) {
      tokens.push({ type: character, value: character });
      index += 1;
    } else {
      throw new Error("invalid_character");
    }
    if (tokens.length > MAX_TOKENS) throw new Error("token_limit");
  }
  if (!tokens.some(token => ["+", "-", "*", "/"].includes(token.type))) {
    throw new Error("no_operation");
  }
  return tokens;
}

function prepareExpression(value) {
  let expression = String(value || "").trim();
  if (!expression || expression.length > MAX_EXPRESSION_LENGTH) return null;

  // Accept an explicit calculator request followed by a separate expression line.
  // Ignore later prose (for example, requests for explanation) so the exact local
  // parser handles the arithmetic instead of sending it to the language model.
  const explicitBlock = expression.match(/^calcola(?:\s+e\s+mostra\s+tutti\s+i\s+passaggi)?\s*:\s*([\s\S]*)$/i);
  if (explicitBlock) {
    const lines = explicitBlock[1].split(/\r?\n/);
    const expressionLines = [];
    for (const line of lines) {
      const candidate = line.trim();
      if (!candidate) {
        if (expressionLines.length) break;
        continue;
      }
      if (!/^[\d\s.,()+\-*\/%×÷:·✕xX−–]+$/.test(candidate)) break;
      expressionLines.push(candidate);
    }
    if (!expressionLines.length) return null;
    expression = expressionLines.join(" ");
  }

  const prefix = expression.match(/^(?:quanto\s+fa|calcola|risolvi|risultato\s+di|esegui\s+il\s+calcolo\s+di)\s+([\s\S]+)$/i);
  if (prefix) {
    expression = prefix[1];
  } else if (!/^[\d\s.,()+\-*/%×÷:·✕xX]+$/.test(expression)) {
    return null;
  }

  expression = expression
    .replace(/[?!;]+$/g, "")
    .replace(/\.$/, "")
    .replace(/[€]/g, "")
    .replace(/\b(?:euro|euros)\b/gi, "")
    .replace(/[×·✕]/g, "*")
    .replace(/[÷:]/g, "/")
    .replace(/[−–]/g, "-")
    .replace(/\bdiviso\s+per\b/gi, "/")
    .replace(/\bdiviso\b/gi, "/")
    .replace(/\b(?:per|volte|di|of)\b/gi, "*")
    .replace(/\bpercento\b|\bpercent\b/gi, "%")
    .replace(/(\d)\s*[xX]\s*(?=\d|\()/g, "$1*")
    .trim();

  if (!expression || expression.length > MAX_EXPRESSION_LENGTH) return null;
  return expression;
}

function parseTokens(tokens) {
  let cursor = 0;
  let operations = 0;

  function parsePrimary(depth = 0) {
    if (depth > MAX_DEPTH) throw new Error("nesting_limit");
    const token = tokens[cursor++];
    let value;

    if (token?.type === "+") {
      value = parsePrimary(depth + 1);
    } else if (token?.type === "-") {
      const positive = parsePrimary(depth + 1);
      value = rational(-positive.n, positive.d);
    } else if (token?.type === "(") {
      value = parseExpression(depth + 1);
      if (tokens[cursor++]?.type !== ")") throw new Error("unmatched_parenthesis");
    } else if (token?.type === "number") {
      value = token.value;
    } else {
      throw new Error("expected_number");
    }

    while (tokens[cursor]?.type === "%") {
      cursor += 1;
      value = rational(value.n, value.d * 100n);
    }
    return value;
  }

  function parseTerm(depth = 0) {
    let value = parsePrimary(depth);
    while (tokens[cursor]?.type === "*" || tokens[cursor]?.type === "/") {
      const operator = tokens[cursor++].type;
      const right = parsePrimary(depth);
      operations += 1;
      if (operations > MAX_OPERATIONS) throw new Error("operation_limit");
      value = operator === "*" ? multiply(value, right) : divide(value, right);
    }
    return value;
  }

  function parseExpression(depth = 0) {
    let value = parseTerm(depth);
    while (tokens[cursor]?.type === "+" || tokens[cursor]?.type === "-") {
      const operator = tokens[cursor++].type;
      const right = parseTerm(depth);
      operations += 1;
      if (operations > MAX_OPERATIONS) throw new Error("operation_limit");
      value = operator === "+" ? add(value, right) : subtract(value, right);
    }
    return value;
  }

  const result = parseExpression();
  if (cursor !== tokens.length) throw new Error("unexpected_token");
  return result;
}

function formatRational(value) {
  if (value.d === 1n) return value.n.toString();

  let remaining = value.d;
  let twos = 0;
  let fives = 0;
  while (remaining % 2n === 0n) {
    remaining /= 2n;
    twos += 1;
  }
  while (remaining % 5n === 0n) {
    remaining /= 5n;
    fives += 1;
  }

  if (remaining === 1n) {
    const scale = Math.max(twos, fives);
    if (scale <= MAX_DECIMAL_PLACES) {
      const factor = 10n ** BigInt(scale);
      const scaled = (value.n * factor) / value.d;
      const negative = scaled < 0n;
      const digits = (negative ? -scaled : scaled).toString().padStart(scale + 1, "0");
      if (scale === 0) return (negative ? "-" : "") + digits;
      const whole = digits.slice(0, -scale);
      const fraction = digits.slice(-scale).replace(/0+$/, "");
      return (negative ? "-" : "") + whole + (fraction ? "." + fraction : "");
    }
  }

  return value.n.toString() + "/" + value.d.toString();
}

/**
 * Evaluate a plain arithmetic expression using exact BigInt rational arithmetic.
 * No eval(), Function(), floating-point arithmetic, network or remote model calls.
 */
export function evaluateArithmeticExpression(expression) {
  try {
    const prepared = prepareExpression(expression);
    if (prepared === null) return null;
    const tokens = tokenize(prepared);
    return formatRational(parseTokens(tokens));
  } catch {
    return null;
  }
}

/**
 * Calculate only explicit calculator-style prompts or bare arithmetic expressions.
 * Natural-language questions with extra prose are intentionally left to the AI.
 */
export function calculateArithmeticPrompt(prompt) {
  const expression = prepareExpression(prompt);
  if (expression === null) return null;
  const result = evaluateArithmeticExpression(expression);
  return result === null ? null : { expression, result };
}

/**
 * Accept an explicit calculator command followed by a short sentence instruction.
 * Only the first arithmetic sentence is evaluated; general word problems stay with the AI.
 */
export function calculateArithmeticChatPrompt(prompt) {
  if (typeof prompt !== "string") return null;
  const value = prompt.trim();
  if (!value) return null;

  // An explicit exactness request must never fall through to a language model.
  // If it exceeds the local parser's bounds or uses unsupported syntax, return
  // a handled error so the chat UI can explain that no approximate answer was made.
  const exactPrefix = value.match(/^calcola\s+esattamente\s*:\s*/i);
  if (exactPrefix) {
    if (value.length > 2000) return { error: "unsupported_exact_calculation" };
    const tail = value.slice(exactPrefix[0].length);
    const candidate = tail.match(/^[\d\s.,()+\-*\/%×÷:·✕xX−–]+/);
    if (candidate) {
      const normalizedCandidate = candidate[0]
        .trim()
        // Join hard-wrapped digits, then normalize isolated operators and line breaks.
        .replace(/(?<=\d)\s+(?=\d)/g, "")
        .replace(/\s+/g, " ");
      const exact = calculateArithmeticPrompt(normalizedCandidate);
      if (exact) return exact;
    }
    return { error: "unsupported_exact_calculation" };
  }

  // A strong exact-output instruction is a contract: never send its arithmetic
  // request to a language model when local parsing or numeric bounds reject it.
  // This also accepts hard-wrapped operands pasted from mobile screens.
  const exactOutputRequest =
    /\b(?:restituisci|fornisci|dammi|riporta)\s+(?:esclusivamente\s+)?(?:il\s+)?risultato\s+intero\b/i.test(value) ||
    /\bsenza\s+(?:arrotondamenti|notazione\s+scientifica)\b/i.test(value);
  if (value.length > 2000) {
    return exactOutputRequest ? { error: "unsupported_exact_calculation" } : null;
  }
  if (exactOutputRequest) {
    const instructionStart = value.search(
      /\b(?:restituisci|fornisci|dammi|riporta)\b|\bsenza\s+(?:arrotondamenti|notazione\s+scientifica)\b/i
    );
    const arithmeticRequest = instructionStart >= 0 ? value.slice(0, instructionStart) : value;

    // Natural-language product prompts may put each operand on its own line.
    // Keep this narrow: require an explicit product request and exactly two
    // standalone integer operands; never infer operands from surrounding prose.
    const asksForTwoNumberProduct =
      /\bprodotto\b|\bmoltiplic(?:a|azione|are)\b/i.test(arithmeticRequest) &&
      /\bdue\s+numeri\b/i.test(arithmeticRequest);
    if (asksForTwoNumberProduct) {
      const operands = arithmeticRequest
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(line => /^\d{1,512}$/.test(line));
      if (operands.length === 2) {
        return calculateArithmeticPrompt(operands[0] + " * " + operands[1]) ||
          { error: "unsupported_exact_calculation" };
      }
      return { error: "unsupported_exact_calculation" };
    }

    const candidate = arithmeticRequest
      .replace(/(?<=\d)\s+(?=\d)/g, "")
      .trim();
    const exact = calculateArithmeticPrompt(candidate);
    return exact || { error: "unsupported_exact_calculation" };
  }

  // Mobile chat often sends an arithmetic expression on its own line followed
  // by a natural-language instruction (for example: "return only the integer").
  // Route only a standalone, syntactically restricted expression line to BigInt.
  const lines = value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (lines.length > 1) {
    const candidates = lines.filter(line =>
      /^[\d\s.,()+\-*\/%×÷:·✕xX−–]+$/.test(line) &&
      /[+*/%×÷:·✕xX−–]/.test(line)
    );
    if (candidates.length === 1) {
      const exact = calculateArithmeticPrompt(candidates[0]);
      if (exact) return exact;
    }
  }

  // Explicit natural-language product prompts may provide the two operands
  // on separate lines instead of writing a calculator expression. Intercept
  // only an unambiguous "product of two numbers" request with exactly two
  // standalone integer lines; all other word problems remain with the AI.
  const asksForTwoNumberProduct =
    /\bprodotto\b|\bmoltiplic(?:a|azione|are)\b/i.test(value) &&
    /\bdue\s+numeri\b/i.test(value);
  if (asksForTwoNumberProduct) {
    const operands = value
      .split(/\r?\n/)
      .map(line => line.trim())
      .filter(line => /^\d{1,512}$/.test(line));
    if (operands.length === 2) {
      return calculateArithmeticPrompt(operands[0] + " * " + operands[1]);
    }
  }

  const match = value.match(/^(?:(?:calcola|quanto\s+fa|risolvi)\s+)(.+?)(?=[.!?](?:\s|$)|$)/i);
  if (match) return calculateArithmeticPrompt(match[1]);

  // Bare arithmetic is common in chat (including mobile stress tests).
  // The strict expression parser rejects prose and unsupported characters,
  // so this does not turn general natural-language questions into calculations.
  return calculateArithmeticPrompt(value);
}
