import "./style.css";
import { generateWords } from "./core/wordGenerator.js";
import { generateCodeSnippet } from "./core/codeGenerator.js";
import { createTypingEngine } from "./core/typingEngine.js";
import { renderWords } from "./ui/renderWords.js";
import { renderCode } from "./ui/renderCode.js";
import { createTimer } from "./core/timer.js";
import { calculateWpm, calculateAccuracy, createWpmTracker } from "./core/stats.js";
import { updateCaretPosition } from "./ui/renderCaret.js";
import { renderWpmGraph } from "./ui/renderGraph.js";
import { getEnterInsertLength, getTabInsertLength } from "./core/autoIndent.js";
import { generateDefinition } from "./core/definitionGenerator.js";

const TIME_OPTIONS = [15, 30, 60, 120];
let selectedDuration = 30;

const TYPE_MODES = ["words", "code", "definitions"];
let selectedTypeMode = "words";

const LANGUAGE_OPTIONS = ["any", "javascript", "python", "java"];
let selectedLanguage = "any";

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
      <div id="typeModeSelector"></div>
      <div id="languageSelector"></div>
      <div id="termDisplay"></div>
      <div id="modeSelector"></div>
      <div id="timerDisplay"></div>
      <div id="wordsWrapper">
        <div id="wordsDisplay"></div>
        <div id="caret"></div>
      </div>
            <textarea id="hiddenInput" autocomplete="off" autofocus spellcheck="false"></textarea>
      <div id="resultsDisplay"></div>
      <div id="restartLine">
        <button id="restartBtn">$ retry</button>
      </div>
    </div>
  </div>
`;

const typeModeSelector = document.querySelector("#typeModeSelector");
const languageSelector = document.querySelector("#languageSelector");
const termDisplay = document.querySelector("#termDisplay");
const modeSelector = document.querySelector("#modeSelector");
const wordsWrapper = document.querySelector("#wordsWrapper");
const wordsDisplay = document.querySelector("#wordsDisplay");
const caret = document.querySelector("#caret");
const hiddenInput = document.querySelector("#hiddenInput");
const timerDisplay = document.querySelector("#timerDisplay");
const resultsDisplay = document.querySelector("#resultsDisplay");
const restartBtn = document.querySelector("#restartBtn");

// build the word vs code buttons once
typeModeSelector.innerHTML = TYPE_MODES.map(
  (m) => `<button class="modeBtn" data-typemode="${m}">${m}</button>`
).join("");

typeModeSelector.querySelectorAll(".modeBtn").forEach((btn) => {
  btn.addEventListener("click", () => {
    selectedTypeMode = btn.dataset.typemode;
    startNewTest();
  });
});

// build the language buttons once, only shown when code mode is active
languageSelector.innerHTML = LANGUAGE_OPTIONS.map(
  (l) => `<button class="modeBtn" data-language="${l}">${l}</button>`
).join("");

languageSelector.querySelectorAll(".modeBtn").forEach((btn) => {
  btn.addEventListener("click", () => {
    selectedLanguage = btn.dataset.language;
    startNewTest();
  });
});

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

let currentTerm = "";

// returns the correct target text based on the current type mode
function generateTarget() {
  if (selectedTypeMode === "code") {
    currentTerm = "";
    return generateCodeSnippet(selectedLanguage);
  }
  if (selectedTypeMode === "definitions") {
    const pair = generateDefinition();
    currentTerm = pair.term;
    return pair.definition;
  }
  currentTerm = "";
  return generateWords(50);
}

// returns the correct html rendering based on the current type mode
function renderTarget(charStates) {
  if (selectedTypeMode === "code") {
    return renderCode(charStates);
  }
  return renderWords(charStates);
}

// shared logic for handling any change to the typed value
// used by both normal typing and the auto indent shortcuts below
function processInput(newValue) {
  if (!timerStarted) {
    timerStarted = true;
    timer.start();
  }

  engine.handleInput(newValue);
  totalTypedChars = engine.getTypedLength();
  wordsDisplay.innerHTML = renderTarget(engine.getCharStates());
  updateCaretPosition(caret, wordsDisplay, totalTypedChars);

  if (engine.isFinished()) {
    endTest();
  }
}

// sets up a brand new test from scratch, used on load, mode change, and restart
function startNewTest() {
  if (timer) {
    timer.stop();
  }

  const target = generateTarget();
  engine = createTypingEngine(target);
  timerStarted = false;
  totalTypedChars = 0;
  testEnded = false;
  wpmTracker = createWpmTracker();

  hiddenInput.value = "";
  hiddenInput.disabled = false;
  resultsDisplay.innerHTML = "";
  timerDisplay.textContent = selectedDuration;

  wordsWrapper.classList.toggle("code-mode", selectedTypeMode === "code");
  wordsDisplay.classList.toggle("code-mode", selectedTypeMode === "code");
  wordsDisplay.innerHTML = renderTarget(engine.getCharStates());
  updateCaretPosition(caret, wordsDisplay, 0);

  termDisplay.textContent = currentTerm ? `> ${currentTerm}` : "";
  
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

  highlightActiveButtons();
  languageSelector.style.display = selectedTypeMode === "code" ? "flex" : "none";
  hiddenInput.focus();
}

function highlightActiveButtons() {
  typeModeSelector.querySelectorAll(".modeBtn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.typemode === selectedTypeMode);
  });

  languageSelector.querySelectorAll(".modeBtn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.language === selectedLanguage);
  });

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

// normal typing, backspacing, pasting, etc
hiddenInput.addEventListener("input", (e) => {
  processInput(e.target.value);
});

// special handling for enter and tab so code mode feels like a real editor
hiddenInput.addEventListener("keydown", (e) => {
  // tab should never move focus away from the input, in any mode
  if (e.key === "Tab") {
    e.preventDefault();
  }

  // enter should never insert a raw newline directly, we control that manually below
  if (e.key === "Enter") {
    e.preventDefault();
  }

  if (selectedTypeMode !== "code") return;

  const targetText = engine.getTargetText();
  const currentLength = hiddenInput.value.length;

  if (e.key === "Enter") {
    const insertLength = getEnterInsertLength(targetText, currentLength);
    if (insertLength > 0) {
      const newValue = hiddenInput.value + targetText.slice(currentLength, currentLength + insertLength);
      hiddenInput.value = newValue;
      processInput(newValue);
    }
  }

  if (e.key === "Tab") {
    const insertLength = getTabInsertLength(targetText, currentLength);
    if (insertLength > 0) {
      const newValue = hiddenInput.value + targetText.slice(currentLength, currentLength + insertLength);
      hiddenInput.value = newValue;
      processInput(newValue);
    }
  }
});

// kick off the first test on page load
startNewTest();