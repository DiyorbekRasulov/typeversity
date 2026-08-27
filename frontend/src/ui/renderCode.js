// renders code snippet char states as html
// newline characters become actual line breaks
// every element keeps the char class so the caret can still find it by index
export function renderCode(charStates) {
  return charStates
    .map((c) => {
      if (c.char === "\n") {
        return `<br class="char ${c.status}" />`;
      }
      const char = c.char === " " ? "&nbsp;" : c.char;
      return `<span class="char ${c.status}">${char}</span>`;
    })
    .join("");
}