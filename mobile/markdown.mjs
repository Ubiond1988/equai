const INLINE_MARKDOWN_PATTERN = /(\*\*[^*\r\n]+?\*\*|__[^_\r\n]+?__|\x60[^\x60\r\n]+?\x60|\*[^*\r\n]+?\*|_[^_\r\n]+?_)/g;

/**
 * Parse a small, safe inline-Markdown subset.
 * Consumers must create DOM nodes and assign textContent; never use innerHTML.
 */
export function parseInlineMarkdown(value) {
  const input = String(value ?? "");
  const tokens = [];
  let cursor = 0;
  let match;

  INLINE_MARKDOWN_PATTERN.lastIndex = 0;
  while ((match = INLINE_MARKDOWN_PATTERN.exec(input))) {
    if (match.index > cursor) {
      tokens.push({ type: "text", text: input.slice(cursor, match.index) });
    }

    const raw = match[0];
    const isStrong = raw.startsWith("**") || raw.startsWith("__");
    const isCode = raw.startsWith("\x60");
    const markerLength = isStrong || isCode ? (isStrong ? 2 : 1) : 1;
    tokens.push({
      type: isCode ? "code" : isStrong ? "strong" : "em",
      text: raw.slice(markerLength, -markerLength)
    });
    cursor = match.index + raw.length;
  }

  if (cursor < input.length) {
    tokens.push({ type: "text", text: input.slice(cursor) });
  }
  return tokens;
}
