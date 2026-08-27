import "./style.css";
import { generateWords } from "./core/wordGenerator.js";
import { createTypingEngine } from "./core/typingEngine.js";
import { renderWords } from "./ui/renderWords.js";
import { createTimer } from "./core/timer.js";
import { calculateWpm, calculateAccuracy, createWpmTracker } from "./core/stats.js";
import { updateCaretPosition } from "./ui/renderCaret.js";
import { renderWpmGraph } from "./ui/renderGraph.js";

const TIME_OPTIONS = [15, 30, 60, 120];
let selectedDuration = 30;

let engine = null;
let timer = null;
let timerStarted = false;
let totalTypedChars = 0;
let wpmTracker = null;
let testEnded = false;

// build the static page shell once, this never gets rebuilt
document.querySelector("#app").innerHTML = `
  <div id="terminalWindow">
    <div id="terminalBar">
      <div id="terminalDots">
        <span class="dot red"></span>
        <span class="dot yellow"></span>
        <span class="dot green"></span>
      </div>
      <div id="terminalTitle">guest@typeversity: ~</div>
    </div>
    <div id="terminalBody">
      <div id="promptLine">guest@typeversity:~$ <span id="promptCommand">run typing_test</span></div>
      <div id="modeSelector"></div>
      <div id="timerDisplay"></div>
      <div id="wordsWrapper">
        <div id="wordsDisplay"></div>
        <div id="caret"></div>
      </div>
      <input type="text" id="hiddenInput" autocomplete="off" autofocus />
      <div id="resultsDisplay"></div>
      <div id="restartLine">
        <button id="restartBtn">$ retry</button>
      </div>
    </div>
  </div>
`;

const modeSelector = document.querySelector("#modeSelector");
const wordsDisplay = document.querySelector("#wordsDisplay");
const caret = document.querySelector("#caret");
const hiddenInput = document.querySelector("#hiddenInput");
const timerDisplay = document.querySelector("#timerDisplay");
const resultsDisplay = document.querySelector("#resultsDisplay");
const restartBtn = document.querySelector("#restartBtn");

// build the time mode buttons once
modeSelector.innerHTML = TIME_OPTIONS.map(
  (t) => `<button class="modeBtn" data-time="${t}">${t}</button>`
).join("");

modeSelector.querySelectorAll(".modeBtn").forEach((btn) => {
  btn.addEventListener("click", () => {
    selectedDuration = Number(btn.dataset.time);
    startNewTest();
  });
});

restartBtn.addEventListener("click", startNewTest);

// clicking the words area or anywhere else refocuses the input
wordsDisplay.addEventListener("click", () => {
  hiddenInput.focus();
});

document.addEventListener("click", () => {
  if (!hiddenInput.disabled) {
    hiddenInput.focus();
  }
});

// sets up a brand new test from scratch, used on load, mode change, and restart
function startNewTest() {
  if (timer) {
    timer.stop();
  }

  const words = generateWords(50);
  engine = createTypingEngine(words);
  timerStarted = false;
  totalTypedChars = 0;
  testEnded = false;
  wpmTracker = createWpmTracker();

  hiddenInput.value = "";
  hiddenInput.disabled = false;
  resultsDisplay.innerHTML = "";
  timerDisplay.textContent = selectedDuration;
  wordsDisplay.innerHTML = renderWords(engine.getCharStates());
  updateCaretPosition(caret, wordsDisplay, 0);

  timer = createTimer(
    selectedDuration,
    (remaining) => {
      timerDisplay.textContent = remaining;
      const elapsedSeconds = selectedDuration - remaining;
      const correctChars = engine.getCorrectCharCount();
      wpmTracker.recordSample(correctChars, elapsedSeconds);
    },
    () => {
      endTest();
    }
  );

  highlightActiveMode();
  hiddenInput.focus();
}

function highlightActiveMode() {
  modeSelector.querySelectorAll(".modeBtn").forEach((btn) => {
    btn.classList.toggle("active", Number(btn.dataset.time) === selectedDuration);
  });
}

function endTest() {
  if (testEnded) return;
  testEnded = true;

  timer.stop();
  engine.forceFinish();
  hiddenInput.disabled = true;

  const elapsedSeconds = selectedDuration - Number(timerDisplay.textContent);
  const correctChars = engine.getCorrectCharCount();
  const wpm = calculateWpm(correctChars, elapsedSeconds || selectedDuration);
  const accuracy = calculateAccuracy(correctChars, totalTypedChars);

  resultsDisplay.innerHTML = `
    <h2>results</h2>
    <p>wpm: ${wpm}</p>
    <p>accuracy: ${accuracy}%</p>
    <div id="graphContainer">${renderWpmGraph(wpmTracker.getSamples())}</div>
  `;
}

// this listener is set once and just reads whatever engine currently exists
hiddenInput.addEventListener("input", (e) => {
  if (!timerStarted) {
    timerStarted = true;
    timer.start();
  }

  engine.handleInput(e.target.value);
  totalTypedChars = engine.getTypedLength();
  wordsDisplay.innerHTML = renderWords(engine.getCharStates());
  updateCaretPosition(caret, wordsDisplay, totalTypedChars);

  if (engine.isFinished()) {
    endTest();
  }
});

// kick off the first test on page load
startNewTest();