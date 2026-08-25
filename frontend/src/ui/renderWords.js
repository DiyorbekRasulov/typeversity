// takes the array of char states and builds html to display them
// each letter gets wrapped in a span with a class matching its status
export function renderWords(charStates) {
  return charStates
    .map((c) => {
      const char = c.char === " " ? "&nbsp;" : c.char;
      return `<span class="char ${c.status}">${char}</span>`;
    })
    .join("");
}