// takes the array of char states and builds html to display them
// groups letters into word spans so a word never splits across lines
// spaces are used as the separator and are not wrapped inside a word span
export function renderWords(charStates) {
  let html = "";
  let currentWord = "";

  charStates.forEach((c, index) => {
    if (c.char === " ") {
      html += `<span class="word">${currentWord}</span>`;
      html += `<span class="char space ${c.status}">&nbsp;</span>`;
      currentWord = "";
    } else {
      currentWord += `<span class="char ${c.status}">${c.char}</span>`;
    }

    // handle the very last word, since there is no trailing space to trigger the push above
    if (index === charStates.length - 1 && currentWord !== "") {
      html += `<span class="word">${currentWord}</span>`;
    }
  });

  return html;
}