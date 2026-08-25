import "./style.css";
import { generateWords } from "./core/wordGenerator.js";
import { createTypingEngine } from "./core/typingEngine.js";
import { renderWords } from "./ui/renderWords.js";
import { createTimer } from "./core/timer.js";
import { calculateWpm, calculateAccuracy } from "./core/stats.js";

const TEST_DURATION = 30;
let totalTypedChars = 0;

const words = generateWords(50);
const engine = createTypingEngine(words);

document.querySelector("#app").innerHTML = `
  <h1>SpeedType</h1>
  <div id="timerDisplay">${TEST_DURATION}</div>
  <div id="wordsDisplay"></div>
  <input type="text" id="hiddenInput" autocomplete="off" autofocus />
  <div id="resultsDisplay"></div>
`;

const wordsDisplay = document.querySelector("#wordsDisplay");
const hiddenInput = document.querySelector("#hiddenInput");
const timerDisplay = document.querySelector("#timerDisplay");
const resultsDisplay = document.querySelector("#resultsDisplay");

wordsDisplay.innerHTML = renderWords(engine.getCharStates());

// timer only starts counting down once the user starts typing
let timerStarted = false;
const timer = createTimer(
  TEST_DURATION,
  (remaining) => {
    timerDisplay.textContent = remaining;
  },
  () => {
    endTest();
  }
);

hiddenInput.addEventListener("input", (e) => {
  if (!timerStarted) {
    timerStarted = true;
    timer.start();
  }

  engine.handleInput(e.target.value);
  totalTypedChars = engine.getTypedLength();
  wordsDisplay.innerHTML = renderWords(engine.getCharStates());

  if (engine.isFinished()) {
    endTest();
  }
});

function endTest() {
  timer.stop();
  engine.forceFinish();
  hiddenInput.disabled = true;

  const elapsedSeconds = TEST_DURATION - Number(timerDisplay.textContent);
  const correctChars = engine.getCorrectCharCount();
  const wpm = calculateWpm(correctChars, elapsedSeconds || TEST_DURATION);
  const accuracy = calculateAccuracy(correctChars, totalTypedChars);

  resultsDisplay.innerHTML = `
    <h2>results</h2>
    <p>wpm: ${wpm}</p>
    <p>accuracy: ${accuracy}%</p>
  `;
}

hiddenInput.focus();

// clicking anywhere on the words area should refocus the hidden input
wordsDisplay.addEventListener("click", () => {
  hiddenInput.focus();
});

// if the input loses focus for any reason, bring it back
// this covers accidental clicks elsewhere on the page
document.addEventListener("click", () => {
  if (!hiddenInput.disabled) {
    hiddenInput.focus();
  }
});