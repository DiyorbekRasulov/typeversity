// figures out how many characters to auto insert when you press enter or tab in code mode
// it checks what whitespace actually comes next in the target, so it always lines up

// enter only does something if the very next target char is a newline,
// then it also grabs the indentation on the next line
export function getEnterInsertLength(target: readonly string[], typedLength: number): number {
  if (target[typedLength] !== "\n") return 0;
  let count = 1;
  while (target[typedLength + count] === " ") count++;
  return count;
}

// tab consumes however many spaces come next in the target
export function getTabInsertLength(target: readonly string[], typedLength: number): number {
  let count = 0;
  while (target[typedLength + count] === " ") count++;
  return count;
}
