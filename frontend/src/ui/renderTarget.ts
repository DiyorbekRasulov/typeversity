// builds the html for the target text once per test, after that only classes change
// every visible char gets the char class so the caret and the class updates can find it by index

function escapeHtml(ch: string): string {
  if (ch === "<") return "&lt;";
  if (ch === ">") return "&gt;";
  if (ch === "&") return "&amp;";
  return ch;
}

// words mode groups letters into word spans so a word never splits across two lines
export function renderWords(target: readonly string[]): string {
  let html = "";
  let word = "";
  target.forEach((ch) => {
    if (ch === " ") {
      // the space rides at the end of its word so a wrapped line never starts with a blank
      html += `<span class="word">${word}<span class="char space">&nbsp;</span></span>`;
      word = "";
    } else {
      word += `<span class="char">${escapeHtml(ch)}</span>`;
    }
  });
  if (word !== "") html += `<span class="word">${word}</span>`;
  return html;
}

// code mode keeps newlines as real line breaks, the newline char itself shows as a small marker
export function renderCode(target: readonly string[]): string {
  return target
    .map((ch) => {
      if (ch === "\n") return `<span class="char newline">↵</span><br />`;
      return `<span class="char">${ch === " " ? "&nbsp;" : escapeHtml(ch)}</span>`;
    })
    .join("");
}
