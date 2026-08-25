// calculates words per minute
// standard formula treats every 5 characters as one word
// elapsedSeconds must be greater than 0 or this breaks
export function calculateWpm(correctChars, elapsedSeconds) {
  if (elapsedSeconds <= 0) return 0;
  const minutes = elapsedSeconds / 60;
  const words = correctChars / 5;
  return Math.round(words / minutes);
}

// calculates accuracy as a percentage
// correctChars and totalTypedChars both count every keystroke attempt
export function calculateAccuracy(correctChars, totalTypedChars) {
  if (totalTypedChars <= 0) return 100;
  return Math.round((correctChars / totalTypedChars) * 100);
}