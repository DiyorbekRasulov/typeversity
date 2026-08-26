// moves the caret element to sit right before the next character to be typed
// typedLength tells us which char index is next
// wordsDisplay is the container holding all the individual char spans
export function updateCaretPosition(caret, wordsDisplay, typedLength) {
  const chars = wordsDisplay.querySelectorAll(".char");
  const target = chars[typedLength];

  if (!target) {
    // typing finished, hide the caret
    caret.style.opacity = "0";
    return;
  }

  caret.style.opacity = "1";

  const wrapperRect = wordsDisplay.parentElement.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();

  caret.style.left = `${targetRect.left - wrapperRect.left}px`;
  caret.style.top = `${targetRect.top - wrapperRect.top}px`;
}