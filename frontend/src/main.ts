import "./style.css";
import type { Language } from "./data/codeSnippets";
import { getEnterInsertLength, getTabInsertLength } from "./core/autoIndent";
import { generateCodeSnippet, generateDefinition, generateWords } from "./core/generators";
import { mapBeforeInput, mapCompositionEnd } from "./core/inputMap";
import { applyInput, charStatus, createSession, type InputEvent, type Session } from "./core/session";
import { sessionStats, wpmSample, type WpmSample } from "./core/stats";
import { updateCaretPosition } from "./ui/caret";
import { renderWpmGraph } from "./ui/renderGraph";
import { renderCode, renderWords } from "./ui/renderTarget";
import { createTimer, type Timer } from "./ui/timer";

const TIME_OPTIONS = [15, 30, 60, 120] as const;
const TYPE_MODES = ["words", "code", "definitions"] as const;
const LANGUAGE_OPTIONS = ["any", "javascript", "python", "java"] as const;

type TypeMode = (typeof TYPE_MODES)[number];

let selectedDuration = 30;
let selectedTypeMode: TypeMode = "words";
let selectedLanguage: Language | "any" = "any";

let session: Session = createSession("");
let timer: Timer | null = null;
let samples: WpmSample[] = [];
let charEls: HTMLElement[] = [];
let lastKeyRepeat = false;
let testEnded = false;

function $<T extends HTMLElement>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`missing element ${selector}`);
  return el;
}

// build the static page shell once, this never gets rebuilt
$("#app").innerHTML = `
  <div id="terminalWindow">
    <div id="terminalBar">
      <div id="terminalDots" aria-hidden="true">
        <span class="dot red"></span>
        <span class="dot yellow"></span>
        <span class="dot green"></span>
      </div>
      <div id="terminalTitle">guest@typeversity: ~</div>
    </div>
    <div id="terminalBody">
      <div id="promptLine">guest@typeversity:~$ <span id="promptCommand">run typing_test</span></div>
      <div id="typeModeSelector" role="group" aria-label="mode"></div>
      <div id="languageSelector" role="group" aria-label="language"></div>
      <div id="termDisplay"></div>
      <div id="modeSelector" role="group" aria-label="seconds"></div>
      <div id="timerDisplay" aria-label="seconds left"></div>
      <div id="wordsWrapper">
        <div id="wordsDisplay" aria-hidden="true"></div>
        <div id="caret"></div>
      </div>
      <textarea id="hiddenInput" aria-label="type the text shown" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea>
      <div id="resultsDisplay" aria-live="polite"></div>
      <div id="restartLine">
        <button id="restartBtn">$ retry</button>
      </div>
    </div>
  </div>
`;

const typeModeSelector = $("#typeModeSelector");
const languageSelector = $("#languageSelector");
const termDisplay = $("#termDisplay");
const modeSelector = $("#modeSelector");
const wordsWrapper = $("#wordsWrapper");
const wordsDisplay = $("#wordsDisplay");
const caret = $("#caret");
const hiddenInput = $<HTMLTextAreaElement>("#hiddenInput");
const timerDisplay = $("#timerDisplay");
const resultsDisplay = $("#resultsDisplay");
const restartBtn = $("#restartBtn");

// builds a row of buttons and calls onPick with the chosen value
function buildButtons<T extends string | number>(container: HTMLElement, options: readonly T[], onPick: (value: T) => void): void {
  container.innerHTML = "";
  for (const option of options) {
    const btn = document.createElement("button");
    btn.className = "modeBtn";
    btn.textContent = String(option);
    btn.dataset.value = String(option);
    btn.addEventListener("click", () => {
      onPick(option);
      startNewTest();
    });
    container.appendChild(btn);
  }
}

buildButtons(typeModeSelector, TYPE_MODES, (m) => (selectedTypeMode = m));
buildButtons(languageSelector, LANGUAGE_OPTIONS, (l) => (selectedLanguage = l));
buildButtons(modeSelector, TIME_OPTIONS, (t) => (selectedDuration = t));

restartBtn.addEventListener("click", startNewTest);

// clicking anywhere that isnt a button puts focus back on the typing input
document.addEventListener("click", (e) => {
  if (e.target instanceof HTMLButtonElement) return;
  if (!hiddenInput.disabled) hiddenInput.focus();
});

// returns the target text for the current mode, and the term heading for definitions
function generateTarget(): { text: string; term: string } {
  if (selectedTypeMode === "code") return { text: generateCodeSnippet(selectedLanguage), term: "" };
  if (selectedTypeMode === "definitions") {
    const pair = generateDefinition();
    return { text: pair.definition, term: pair.term };
  }
  return { text: generateWords(50), term: "" };
}

// only touches the chars that could have changed, instead of rebuilding the whole display
function paintRange(from: number, to: number): void {
  for (let i = Math.max(from, 0); i < Math.min(to, charEls.length); i++) {
    const el = charEls[i];
    if (el) el.className = el.className.replace(/ (correct|incorrect)$/, "") + statusClass(i);
  }
}

function statusClass(i: number): string {
  const status = charStatus(session, i);
  return status === "pending" ? "" : ` ${status}`;
}

// every input goes through here, keys, ime, paste, backspace, auto indent
function dispatch(ev: InputEvent): void {
  if (testEnded) return;
  const before = session;
  session = applyInput(session, ev);
  if (session === before) return;

  if (before.startedAt === null && session.startedAt !== null) timer?.start();

  const lo = Math.min(before.typed.length, session.typed.length);
  const hi = Math.max(before.typed.length, session.typed.length);
  paintRange(lo, hi);
  updateCaretPosition(caret, charEls, session.typed.length);

  if (session.finishedAt !== null) endTest();
}

// sets up a brand new test from scratch, used on load, mode change, and restart
function startNewTest(): void {
  timer?.stop();

  const { text, term } = generateTarget();
  session = createSession(text);
  samples = [];
  testEnded = false;

  hiddenInput.value = "";
  hiddenInput.disabled = false;
  resultsDisplay.innerHTML = "";
  timerDisplay.textContent = String(selectedDuration);

  const codeMode = selectedTypeMode === "code";
  wordsWrapper.classList.toggle("code-mode", codeMode);
  wordsDisplay.classList.toggle("code-mode", codeMode);
  wordsDisplay.innerHTML = codeMode ? renderCode(session.target) : renderWords(session.target);
  charEls = Array.from(wordsDisplay.querySelectorAll<HTMLElement>(".char"));
  updateCaretPosition(caret, charEls, 0);

  termDisplay.textContent = term ? `> ${term}` : "";

  timer = createTimer(
    selectedDuration,
    (remaining) => {
      timerDisplay.textContent = String(remaining);
      samples.push(wpmSample(session, performance.now()));
    },
    endTest,
  );

  highlightActiveButtons();
  languageSelector.style.display = codeMode ? "flex" : "none";
  hiddenInput.focus();
}

function highlightActiveButtons(): void {
  const mark = (container: HTMLElement, value: string): void => {
    container.querySelectorAll<HTMLButtonElement>(".modeBtn").forEach((btn) => {
      const active = btn.dataset.value === value;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  };
  mark(typeModeSelector, selectedTypeMode);
  mark(languageSelector, selectedLanguage);
  mark(modeSelector, String(selectedDuration));
}

function endTest(): void {
  if (testEnded) return;
  testEnded = true;
  timer?.stop();
  hiddenInput.disabled = true;

  const stats = sessionStats(session, performance.now());
  const pasteNote = session.ignored.paste > 0 ? `<p>paste blocked: ${session.ignored.paste}x</p>` : "";

  resultsDisplay.innerHTML = `
    <h2>results</h2>
    <p>wpm: ${Math.round(stats.wpm)}</p>
    <p>accuracy: ${Math.round(stats.accuracy * 100)}%</p>
    ${pasteNote}
    <div id="graphContainer">${renderWpmGraph(samples)}</div>
  `;
  restartBtn.focus();
}

// the browser tells us exactly what kind of input this is, so we never have to diff the textarea
hiddenInput.addEventListener("beforeinput", (e) => {
  const action = mapBeforeInput(e, e.timeStamp, lastKeyRepeat);
  if (action.type === "compose") return; // let the ime draw its preview
  e.preventDefault();
  if (action.type === "apply") dispatch(action.event);
});

// ime and dead key input finishes here with the committed text
hiddenInput.addEventListener("compositionend", (e) => {
  const ev = mapCompositionEnd(e.data, e.timeStamp);
  hiddenInput.value = "";
  if (ev) dispatch(ev);
});

// enter and tab are handled here so code mode feels like a real editor
hiddenInput.addEventListener("keydown", (e) => {
  lastKeyRepeat = e.repeat;

  // escape is the keyboard way to restart
  if (e.key === "Escape") {
    e.preventDefault();
    startNewTest();
    return;
  }
  if (e.key !== "Enter" && e.key !== "Tab") return;
  if (e.isComposing) return;
  e.preventDefault(); // tab must never move focus, enter must never insert on its own
  if (selectedTypeMode !== "code" || e.repeat) return;

  const t = e.timeStamp;
  if (e.key === "Enter") {
    const indent = getEnterInsertLength(session.target, session.typed.length) - 1;
    dispatch({ kind: "insert", text: "\n", t, source: "key" });
    if (indent > 0) dispatch({ kind: "insert", text: " ".repeat(indent), t, source: "auto" });
  } else {
    const spaces = getTabInsertLength(session.target, session.typed.length);
    if (spaces > 0) dispatch({ kind: "insert", text: " ".repeat(spaces), t, source: "auto" });
  }
});

// kick off the first test on page load
startNewTest();
