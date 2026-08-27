// figures out how many characters to auto insert when the user presses enter or tab in code mode
// this lets enter jump to the next line with correct indentation, and tab jump to the next indentation stop
// it works by checking what whitespace actually exists next in the target text, so it always lines up correctly

// call this when the user presses enter
// only does something if the very next target char is actually a newline
export function getEnterInsertLength(targetText, typedLength) {
  let i = typedLength;
  if (targetText[i] !== "\n") return 0;

  let count = 1;
  i++;
  while (targetText[i] === " ") {
    count++;
    i++;
  }
  return count;
}

// call this when the user presses tab
// consumes however many space characters come next in the target text
export function getTabInsertLength(targetText, typedLength) {
  let i = typedLength;
  let count = 0;
  while (targetText[i] === " ") {
    count++;
    i++;
  }
  return count;
}