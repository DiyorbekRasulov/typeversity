// this tracks the state of the typing test
// words is the array of target words joined into one string of characters
// input is what the user has typed so far
export function createTypingEngine(words)
{
  // accepts either an array of words (joined with spaces) or a raw string (like code)
  const targetText = Array.isArray(words) ? words.join(" ") : words;
  let typedText = "";
  let startTime = null;
  let finished = false;

  // call this every time the user presses a key
  function handleInput(newValue) {
    if (finished) return;

    // start the timer on the first keystroke, not before
    if (startTime === null && newValue.length > 0) {
      startTime = Date.now();
    }

    typedText = newValue;

    // test ends when typed length matches target length
    if (typedText.length >= targetText.length) {
      finished = true;
    }
  }

  // returns an array of objects describing each character
  // status is one of correct, incorrect, or pending
  function getCharStates() {
    const states = [];
    for (let i = 0; i < targetText.length; i++) {
      let status = "pending";
      if (i < typedText.length) {
        status = typedText[i] === targetText[i] ? "correct" : "incorrect";
      }
      states.push({ char: targetText[i], status });
    }
    return states;
  }

  // counts how many typed characters are correct so far
  function getCorrectCharCount() {
    let count = 0;
    for (let i = 0; i < typedText.length; i++) {
      if (typedText[i] === targetText[i]) count++;
    }
    return count;
  }

  function getStartTime() {
    return startTime;
  }

  function isFinished() {
    return finished;
  }

  function getTypedLength() {
    return typedText.length;
  }

  function getTargetText() {
    return targetText;
  }

  function forceFinish() {
    finished = true;
  }

  return {
    handleInput,
    getCharStates,
    getCorrectCharCount,
    getStartTime,
    isFinished,
    getTypedLength,
    forceFinish,
    getTargetText
  };
}