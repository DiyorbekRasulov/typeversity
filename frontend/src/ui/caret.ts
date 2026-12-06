// moves the caret to sit right before the next char to type
// uses transform instead of left and top so the browser doesnt have to redo layout
export function updateCaretPosition(caret: HTMLElement, chars: readonly HTMLElement[], typedLength: number): void {
  const target = chars[typedLength];
  const wrapper = caret.parentElement;
  if (!target || !wrapper) {
    caret.style.visibility = "hidden"; // typing finished, hide the caret, opacity would fight the blink animation
    return;
  }
  const wrapperRect = wrapper.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  caret.style.visibility = "";
  caret.style.transform = `translate(${targetRect.left - wrapperRect.left}px, ${targetRect.top - wrapperRect.top}px)`;
}
