const MAX_EXPRESSION_LENGTH = 160;
const MAX_TOKENS = 64;

function gcd(a, b) {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b) [a, b] = [b, a % b];
  return a || 1n;
}

function rational(n, d = 1n) {
  if (d === 0n) throw new Error("Divisione per zero.");
  if (d < 0n) { n = -n; d = -d; }
  const g = gcd(n, d);
  return { n: n / g, d: d / g };
}

function tokenize(source) {
  const tokens = [];
  let i = 0;
  while (i < source.length) {
    if (/\s/.test(source[i])) { i++; continue; }
    const rest = source.slice(i);
    const number = rest.match(/^\d+(?:[.,]\d+)?/);
    if (number) {
      const normalized = number[0].replace(",", ".");
      const [whole, fraction = ""] = normalized.split(".");
      const scale = 10n ** BigInt(fraction.length);
      tokens.push({ type: "number", value: rational(BigInt(whole + fraction), scale) });
      i += number[0].length;
    } else if ("+-*/×÷()".includes(source[i])) {
      const value = source[i] === "×" ? "*" : source[i] === "÷" ? "/" : source[i];
      tokens.push({ type: "operator", value });
      i++;
    } else {
      throw new Error("Carattere non valido.");
    }
    if (tokens.length > MAX_TOKENS) throw new Error("Espressione troppo complessa.");
  }
  return tokens;
}

function evaluate(tokens) {
  let index = 0;
  function primary() {
    const token = tokens[index++];
    if (!token) throw new Error("Espressione incompleta.");
    if (token.type === "number") return token.value;
    if (token.value === "+" || token.value === "-") {
      const value = primary();
      return token.value === "-" ? rational(-value.n, value.d) : value;
    }
    if (token.value === "(") {
      const value = expression(0);
      if (tokens[index++]?.value !== ")") throw new Error("Parentesi non bilanciate.");
      return value;
    }
    throw new Error("Numero atteso.");
  }
  function expression(minPrecedence) {
    let left = primary();
    while (index < tokens.length) {
      const op = tokens[index]?.value;
      const precedence = op === "+" || op === "-" ? 1 : op === "*" || op === "/" ? 2 : -1;
      if (precedence < minPrecedence) break;
      index++;
      const right = expression(precedence + 1);
      if (op === "+") left = rational(left.n * right.d + right.n * left.d, left.d * right.d);
      else if (op === "-") left = rational(left.n * right.d - right.n * left.d, left.d * right.d);
      else if (op === "*") left = rational(left.n * right.n, left.d * right.d);
      else left = rational(left.n * right.d, left.d * right.n);
    }
    return left;
  }
  const result = expression(0);
  if (index !== tokens.length) throw new Error("Espressione non valida.");
  return result;
}

function formatRational(value) {
  let denominator = value.d;
  let twos = 0, fives = 0;
  while (denominator % 2n === 0n) { denominator /= 2n; twos++; }
  while (denominator % 5n === 0n) { denominator /= 5n; fives++; }
  if (denominator !== 1n) return value.n + "/" + value.d;
  const places = Math.max(twos, fives);
  const scaled = value.n * (10n ** BigInt(places)) / value.d;
  if (!places) return String(scaled);
  const negative = scaled < 0n;
  const digits = (negative ? -scaled : scaled).toString().padStart(places + 1, "0");
  const whole = digits.slice(0, -places);
  const fraction = digits.slice(-places).replace(/0+$/, "");
  return (negative ? "-" : "") + whole + (fraction ? "." + fraction : "");
}

/**
 * Detects and evaluates a standalone arithmetic expression embedded in a
 * short natural-language request. Returns null for ordinary prose.
 * All arithmetic is exact BigInt rational arithmetic; no model/cloud call.
 */
export function calculateArithmeticRequest(input) {
  if (typeof input !== "string" || input.length > 2000) return null;
  const candidates = input.match(/(?:^|[^\\p{L}\\p{N}_])([+-]?(?:\\d+(?:[.,]\\d+)?|\\(\\s*[+-]?\\d+(?:[.,]\\d+)?(?:\\s*[+*/×÷-]\\s*[+-]?\\d+(?:[.,]\\d+)?)+\\s*\\))(?:\\s*[+*/×÷-]\\s*[+-]?\\d+(?:[.,]\\d+)?)+)(?=$|[^\\p{L}\\p{N}_])/u);
  if (!candidates) return null;
  const expression = candidates[1].trim();
  if (expression.length > MAX_EXPRESSION_LENGTH) return null;
  try {
    const tokens = tokenize(expression);
    if (tokens.length < 3) return null;
    const value = evaluate(tokens);
    return { expression, result: formatRational(value) };
  } catch {
    return null;
  }
}
