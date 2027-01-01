import "./style.css";
import type { Language } from "./data/codeSnippets";
import { drillWords } from "./data/drillWords";
import { getEnterInsertLength, getTabInsertLength } from "./core/autoIndent";
import { dailyStatus, dailyText, describeStreak, shareText, shortDay } from "./core/daily";
import { buildDrill } from "./core/drill";
import { newExperiment, nextStep, PLAN, recordStep, textForStep, WORDS_PER_SESSION } from "./core/experiment";
import { generateCodeSnippet, generateDefinition, generateWords } from "./core/generators";
import { describeLead, describeResult, ghostTyped, makeGhost, type Ghost } from "./core/ghost";
import { appendHistory, fromSaved, toSaved, type SavedSession, type SessionTag } from "./core/history";
import { mapBeforeInput, mapCompositionEnd } from "./core/inputMap";
import { progress, toResult } from "./core/results";
import { applyInput, charStatus, createSession, type InputEvent, type Session } from "./core/session";
import { keyStats, sessionStats, wpmSample, type WpmSample } from "./core/stats";
import { isDrillable, rankWeakness } from "./core/weakness";
import { accountsEnabled } from "./api";
import { setUpAccount } from "./ui/account";
import { updateCaretPosition } from "./ui/caret";
import { renderExperiment } from "./ui/experimentView";
import { renderHeatmap, renderWeakList } from "./ui/heatmap";
import { renderProgress } from "./ui/progressTable";
import { renderWpmGraph } from "./ui/renderGraph";
import { renderCode, renderWords } from "./ui/renderTarget";
import { cleanName, mergeImport, TEXT_SIZES, THEMES } from "./core/settings";
import {
  downloadExport,
  loadExperiment,
  loadHistory,
  loadResults,
  loadSettings,
  saveExperiment,
  saveHistory,
  saveResults,
  saveSettings,
} from "./ui/storage";
import { createTimer, type Timer } from "./ui/timer";

const TIME_OPTIONS = [15, 30, 60, 120] as const;
const TYPE_MODES = ["words", "code", "definitions", "drill", "daily"] as const;
const DRILL_TARGETS = 5;
const MIN_KEYSTROKES_TO_SAVE = 10;
const RACE_LIST_SIZE = 5;
// drills need some history before your weak spots mean anything
const MIN_HISTORY_KEYSTROKES = 300;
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
let history = loadHistory();
let results = loadResults(history);
let experiment = loadExperiment();
let settings = loadSettings();
let activeStep: SessionTag | null = null; // set while an experiment session is running
let race: { ghost: Ghost; label: string } | null = null; // set while racing a past run
let ghostFrame = 0;
let ghostPos = 0;

function $<T extends HTMLElement>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`missing element ${selector}`);
  return el;
}

// build the static page shell once, this never gets rebuilt
$("#app").innerHTML = `
  <header id="topBar">
    <button id="brandBtn" title="start a new test">typeversity</button>
    <div class="menuHolder">
      <button id="settingsBtn" aria-label="settings" title="settings" aria-expanded="false" aria-controls="settingsPanel">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <circle cx="12" cy="12" r="6.5" /><circle cx="12" cy="12" r="2.5" />
          <path stroke-width="3" d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4M4.6 4.6l2.8 2.8M16.6 16.6l2.8 2.8M4.6 19.4l2.8-2.8M16.6 7.4l2.8-2.8" />
        </svg>
      </button>
      <div id="settingsPanel" class="menu" hidden>
        <h2>settings</h2>
        <p><label>theme <select id="themeSelect"></select></label></p>
        <p>text size ${TEXT_SIZES.map((sz) => `<button class="modeBtn" data-action="size" data-size="${sz}">${sz}</button>`).join(" ")}</p>
        <div class="actions">
          <button class="linkBtn" data-action="export">export data</button>
          <button class="linkBtn" data-action="import">import data</button>
          <button class="linkBtn" data-action="reset-data">reset data</button>
        </div>
        <p id="settingsNote" role="status"></p>
      </div>
    </div>
    <div class="menuHolder">
      <button id="accountBtn" title="your profile" aria-expanded="false" aria-controls="accountPanel"><span class="userName"></span><span id="loginHint"> log in</span></button>
      <div id="accountPanel" class="menu" hidden>
        <p id="nameRow"><label>name <input id="nameInput" maxlength="16" spellcheck="false" autocomplete="off" /></label></p>
        <div id="accountBody"></div>
      </div>
    </div>
  </header>
  <div id="terminalWindow">
    <div id="terminalBar">
      <div id="terminalDots" aria-hidden="true">
        <span class="dot red"></span>
        <span class="dot yellow"></span>
        <span class="dot green"></span>
      </div>
      <div id="terminalTitle"><span class="userName"></span>@typeversity: ~</div>
    </div>
    <div id="terminalBody">
      <div id="promptLine"><span class="userName"></span>@typeversity:~$ <span id="promptCommand">run typing_test</span></div>
      <div id="typeModeSelector" role="group" aria-label="mode"></div>
      <div id="languageSelector" role="group" aria-label="language"></div>
      <div id="termDisplay"></div>
      <div id="modeSelector" role="group" aria-label="seconds"></div>
      <div id="timerDisplay" aria-label="seconds left"></div>
      <div id="raceStatus" aria-hidden="true" hidden></div>
      <div id="wordsWrapper">
        <div id="wordsDisplay" aria-hidden="true"></div>
        <div id="ghostCaret" hidden></div>
        <div id="caret"></div>
      </div>
      <div id="targetText" class="srOnly"></div>
      <textarea id="hiddenInput" aria-label="type the text shown" aria-describedby="targetText" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea>
      <div id="resultsDisplay" aria-live="polite"></div>
      <div id="restartLine">
        <button id="restartBtn">retry</button>
        <button id="statsBtn" aria-expanded="false" aria-controls="statsPanel">stats</button>
      </div>
      <div id="statsPanel" hidden></div>
      <input id="importFile" type="file" accept="application/json,.json" hidden />
      <div id="keyHint">esc restart · shift+tab leave the text box · <span id="savedWhere"></span></div>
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
const ghostCaret = $("#ghostCaret");
const raceStatus = $("#raceStatus");
const hiddenInput = $<HTMLTextAreaElement>("#hiddenInput");
const timerDisplay = $("#timerDisplay");
const resultsDisplay = $("#resultsDisplay");
const restartBtn = $("#restartBtn");
const statsBtn = $("#statsBtn");
const statsPanel = $("#statsPanel");
const accountBtn = $("#accountBtn");
const accountPanel = $("#accountPanel");
const settingsBtn = $("#settingsBtn");
const settingsPanel = $("#settingsPanel");
const settingsNote = $("#settingsNote");
const nameInput = $<HTMLInputElement>("#nameInput");
const savedWhere = $("#savedWhere");
const targetText = $("#targetText");
const themeSelect = $<HTMLSelectElement>("#themeSelect");
const importFile = $<HTMLInputElement>("#importFile");

const account = setUpAccount({
  panel: $("#accountBody"),
  getResults: () => results,
  setResults: (merged) => {
    results = merged;
    saveResults(results);
    if (!statsPanel.hidden) renderStats();
  },
  clearSaved,
  onChange: () => {
    applySettings();
    if (!statsPanel.hidden) renderStats();
  },
});

// puts the saved name, text size and theme on the page
function applySettings(): void {
  const user = account.current();
  document.querySelectorAll(".userName").forEach((el) => (el.textContent = user?.username ?? settings.name));
  $("#loginHint").hidden = user !== null || !accountsEnabled;
  $("#nameRow").hidden = user !== null; // an account already has a name
  nameInput.value = settings.name;
  settingsPanel.querySelectorAll<HTMLButtonElement>("[data-size]").forEach((btn) => {
    const active = btn.dataset.size === settings.textSize;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
  savedWhere.textContent = user ? "saved in this browser and your account" : "everything is saved in this browser only";
  document.body.dataset.size = settings.textSize;
  document.body.dataset.theme = settings.theme;
  // phones colour the browser bar with this
  const page = getComputedStyle(document.body).backgroundColor;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", page);
}
applySettings();

themeSelect.innerHTML = THEMES.map((t) => `<option>${t}</option>`).join("");
themeSelect.value = settings.theme;
themeSelect.addEventListener("change", () => {
  settings = { ...settings, theme: THEMES.find((t) => t === themeSelect.value) ?? settings.theme };
  saveSettings(settings);
  applySettings();
  // themes use different fonts, so the letters move and the carets have to follow
  updateCaretPosition(caret, charEls, session.typed.length);
  if (race) updateCaretPosition(ghostCaret, charEls, ghostPos);
});

nameInput.addEventListener("change", () => {
  settings = { ...settings, name: cleanName(nameInput.value) };
  saveSettings(settings);
  applySettings();
});

// the two menus in the top bar, opening one closes the other
const menus = [
  { btn: settingsBtn, panel: settingsPanel },
  { btn: accountBtn, panel: accountPanel },
];

function showMenu(open: HTMLElement | null): void {
  for (const { btn, panel } of menus) {
    panel.hidden = panel !== open;
    btn.setAttribute("aria-expanded", String(panel === open));
  }
}

for (const { btn, panel } of menus) {
  btn.addEventListener("click", () => {
    if (panel === accountPanel && accountsEnabled) account.render();
    showMenu(panel.hidden ? panel : null);
  });
}

// escape closes an open menu first, and only restarts the test when there is none
// capture makes this run before the typing box sees the key
document.addEventListener(
  "keydown",
  (e) => {
    const open = menus.find(({ panel }) => !panel.hidden);
    if (e.key !== "Escape" || !open) return;
    e.preventDefault();
    e.stopPropagation();
    showMenu(null);
    open.btn.focus();
  },
  true,
);

$("#brandBtn").addEventListener("click", startNewTest);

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
      activeStep = null;
      race = null;
      startNewTest();
    });
    container.appendChild(btn);
  }
}

buildButtons(typeModeSelector, TYPE_MODES, (m) => (selectedTypeMode = m));
buildButtons(languageSelector, LANGUAGE_OPTIONS, (l) => (selectedLanguage = l));
buildButtons(modeSelector, TIME_OPTIONS, (t) => (selectedDuration = t));

restartBtn.addEventListener("click", startNewTest);

// things that need their own clicks and keys, so focus shouldnt be pulled away from them
const isControl = (el: EventTarget | null): boolean =>
  el instanceof HTMLButtonElement || el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLLabelElement;

// clicking anywhere that isnt a control puts focus back on the typing input
document.addEventListener("click", (e) => {
  // the path still has the menu in it even if the click redrew what was inside
  if (e.composedPath().some((el) => el instanceof HTMLElement && el.className === "menuHolder")) return;
  showMenu(null);
  if (isControl(e.target)) return;
  if (!hiddenInput.disabled) hiddenInput.focus();
});

// picks your weakest letter pairs from recent history and builds words around them
function generateDrill(): { text: string; term: string } {
  const recent = history.slice(-50).map(fromSaved);
  const keystrokes = recent.reduce((n, s) => n + s.keystrokes.length, 0);
  if (keystrokes < MIN_HISTORY_KEYSTROKES) {
    const left = MIN_HISTORY_KEYSTROKES - keystrokes;
    return { text: generateWords(WORDS_PER_SESSION, Math.random, drillWords), term: `warming up, ${left} more keystrokes until drills adapt to you` };
  }
  const targets = rankWeakness(keyStats(recent).bigrams, isDrillable)
    .slice(0, DRILL_TARGETS)
    .map((w) => w.gram);
  return { text: buildDrill(targets, drillWords, WORDS_PER_SESSION, Math.random), term: `drilling: ${targets.join(" ")}` };
}

// returns the target text for the current mode, and the term heading for definitions
function generateTarget(): { text: string; term: string } {
  if (race) return { text: race.ghost.text, term: `racing ${race.label}, pick a mode to leave` };
  if (activeStep !== null) {
    const n = experiment.sessions.length + 1;
    return { text: textForStep(experiment, activeStep, drillWords, Math.random), term: `experiment ${n}/${PLAN.length}: ${activeStep}` };
  }
  if (selectedTypeMode === "drill") return generateDrill();
  if (selectedTypeMode === "daily") {
    const today = new Date();
    const { streak } = dailyStatus(history, today);
    return { text: dailyText(today), term: `daily challenge, ${shortDay(today)}${streak > 0 ? `, ${describeStreak(streak)}` : ""}` };
  }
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
  if (race) {
    if (before.startedAt === null) ghostFrame = requestAnimationFrame(moveGhost);
    showLead();
  }

  if (session.finishedAt !== null) endTest();
}

function raceMode(saved: SavedSession): TypeMode | undefined {
  // experiment texts are left out, retyping them would train the pairs its meant to leave alone
  return TYPE_MODES.find((m) => m === saved.mode);
}

const dayOf = (saved: SavedSession): string => shortDay(new Date(saved.at));

function startRace(saved: SavedSession): void {
  const mode = raceMode(saved);
  const ghost = makeGhost(saved);
  if (!mode || !ghost) return;
  selectedTypeMode = mode;
  activeStep = null;
  race = { ghost, label: `your ${Math.round(saved.wpm)} wpm run from ${dayOf(saved)}` };
  startNewTest();
}

// the ghost follows the clock and not a frame count, so a slow frame or a hidden tab cant slow it down
function moveGhost(): void {
  if (!race || testEnded || session.startedAt === null) return;
  const elapsed = performance.now() - session.startedAt;
  const pos = ghostTyped(race.ghost, elapsed);
  if (pos !== ghostPos) {
    ghostPos = pos;
    updateCaretPosition(ghostCaret, charEls, pos);
    showLead();
  }
  if (elapsed < race.ghost.finishMs) ghostFrame = requestAnimationFrame(moveGhost);
}

function showLead(): void {
  if (!race) return;
  const done = ghostPos === race.ghost.text.length;
  raceStatus.textContent = `${done ? "ghost finished, " : ""}${describeLead(session.typed.length, ghostPos)}`;
}

// sets up a brand new test from scratch, used on load, mode change, restart, and the name in the top bar
function startNewTest(): void {
  timer?.stop();
  cancelAnimationFrame(ghostFrame);

  const { text, term } = generateTarget();
  session = createSession(text);
  samples = [];
  testEnded = false;

  hiddenInput.value = "";
  hiddenInput.disabled = false;
  resultsDisplay.innerHTML = "";
  // drills, dailies, races and experiment sessions run until the text is done so every session is the same length
  const timed = selectedTypeMode !== "drill" && selectedTypeMode !== "daily" && activeStep === null && race === null;
  timerDisplay.textContent = timed ? String(selectedDuration) : "0";
  modeSelector.style.display = timed ? "flex" : "none";

  const codeMode = selectedTypeMode === "code";
  wordsWrapper.classList.toggle("code-mode", codeMode);
  wordsDisplay.classList.toggle("code-mode", codeMode);
  wordsDisplay.innerHTML = codeMode ? renderCode(session.target) : renderWords(session.target);
  charEls = Array.from(wordsDisplay.querySelectorAll<HTMLElement>(".char"));
  targetText.textContent = text;
  updateCaretPosition(caret, charEls, 0);

  ghostPos = 0;
  ghostCaret.hidden = race === null;
  raceStatus.hidden = race === null;
  raceStatus.textContent = "the ghost starts when you do";
  if (race) updateCaretPosition(ghostCaret, charEls, 0);

  termDisplay.textContent = term;

  timer = createTimer(
    timed ? selectedDuration : null,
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
  wordsWrapper.classList.remove("blurred");

  const now = performance.now();
  const stats = sessionStats(session, now);
  const raceNote = race ? `<p>${describeResult(stats.elapsedMs, race.ghost.finishMs)}</p>` : "";
  const sessionNote = saveSession(now);
  const pasteNote = session.ignored.paste > 0 ? `<p>paste blocked: ${session.ignored.paste}x</p>` : "";

  resultsDisplay.innerHTML = `
    <h2>results</h2>
    ${raceNote}
    <p>wpm: ${Math.round(stats.wpm)}</p>
    <p>accuracy: ${Math.round(stats.accuracy * 100)}%</p>
    ${pasteNote}
    ${sessionNote}
    <div id="graphContainer">${renderWpmGraph(samples)}</div>
  `;
  const next = resultsDisplay.querySelector<HTMLButtonElement>("[data-action]");
  (next ?? restartBtn).focus();
  if (!statsPanel.hidden) renderStats();
}

function renderDaily(): string {
  const { best, tries, streak } = dailyStatus(history, new Date());
  if (!best) return "";
  return `<p>daily: best ${Math.round(best.wpm)} wpm today, ${tries === 1 ? "first try" : `${tries} tries`}, ${describeStreak(streak)}</p>`;
}

async function copyDaily(btn: HTMLButtonElement): Promise<void> {
  const today = new Date();
  try {
    await navigator.clipboard.writeText(shareText(dailyStatus(history, today), today, location.origin + location.pathname));
    btn.textContent = "copied";
  } catch {
    btn.textContent = "couldnt copy, the browser blocked it";
  }
}

// stores the finished test, and moves the experiment along if this was one of its sessions
// gives back the html for whatever you can do next
function saveSession(now: number): string {
  if (session.keystrokes.length < MIN_KEYSTROKES_TO_SAVE) return "";
  const mode = activeStep !== null ? "experiment" : selectedTypeMode;
  const saved = toSaved(session, mode, Date.now(), now, activeStep ?? undefined);
  history = appendHistory(history, saved);
  saveHistory(history);
  results = [...results, toResult(saved)];
  saveResults(results);
  account.sync();

  if (activeStep === null) {
    const raceBtn = makeGhost(saved) ? `<button class="linkBtn" data-action="race-last">race this run</button>` : "";
    // racing an older daily isnt todays challenge, so theres nothing to share
    if (mode !== "daily" || saved.target !== dailyText(new Date())) return raceBtn;
    return `${renderDaily()}<div class="actions">${raceBtn}<button class="linkBtn" data-action="copy-daily">copy result</button></div>`;
  }
  // only a finished text counts, a session abandoned halfway would skew the measurement
  if (session.finishedAt === null) return "";
  experiment = recordStep(experiment, saved, drillWords, Math.random);
  saveExperiment(experiment);
  activeStep = nextStep(experiment);
  if (activeStep === null) return `<p>experiment done, open stats to see the result</p>`;
  return `<p>experiment ${experiment.sessions.length}/${PLAN.length} done</p><button class="linkBtn" data-action="experiment-next">next: ${activeStep}</button>`;
}

// the newest few runs that can be raced, each button carries its index in history
function renderRaceList(): string {
  const rows: string[] = [];
  for (let i = history.length - 1; i >= 0 && rows.length < RACE_LIST_SIZE; i--) {
    const saved = history[i];
    const mode = saved && raceMode(saved);
    if (!mode || !makeGhost(saved)) continue;
    const wpm = Math.round(saved.wpm);
    const day = dayOf(saved);
    rows.push(
      `<tr><td>${day}</td><td>${mode}</td><td>${wpm}</td><td><button class="linkBtn" data-action="race" data-index="${i}" aria-label="race your ${wpm} wpm ${mode} run from ${day}">race</button></td></tr>`,
    );
  }
  if (rows.length === 0) return `<p>no runs to race yet, finish a test first</p>`;
  return `<table class="weakTable"><thead><tr><th>day</th><th>mode</th><th>wpm</th><th></th></tr></thead><tbody>${rows.join("")}</tbody></table>`;
}

function renderStats(): void {
  const all = history.map(fromSaved);
  const { keys, bigrams } = keyStats(all);
  const first = results[0];
  const since = first ? new Date(first.at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }).toLowerCase() : "";
  statsPanel.innerHTML = `
    <h2>progress</h2>
    ${since ? `<p>typing since ${since}</p>` : ""}
    ${renderProgress(progress(results, new Date()))}
    <h2>key speed</h2>
    ${renderHeatmap(rankWeakness(keys, (k) => /^[a-z]$/.test(k)))}
    <h2>weakest letter pairs</h2>
    ${renderWeakList(rankWeakness(bigrams, isDrillable).filter((w) => w.attempts >= 3).slice(0, 8))}
    <h2>race a past run</h2>
    ${renderRaceList()}
    ${renderExperiment(experiment)}
  `;
}

statsBtn.addEventListener("click", () => {
  statsPanel.hidden = !statsPanel.hidden;
  statsBtn.setAttribute("aria-expanded", String(!statsPanel.hidden));
  if (!statsPanel.hidden) renderStats();
});

function closeStats(): void {
  statsPanel.hidden = true;
  statsBtn.setAttribute("aria-expanded", "false");
}

function clearSaved(): void {
  history = [];
  results = [];
  experiment = newExperiment();
  saveHistory(history);
  saveResults(results);
  saveExperiment(experiment);
  if (race || activeStep !== null) {
    race = null;
    activeStep = null;
    startNewTest();
  }
}

// one listener for every action button inside the results, stats and settings panels
function handleAction(e: Event): void {
  const btn = e.target instanceof HTMLElement ? e.target.closest<HTMLButtonElement>("[data-action]") : null;
  if (!btn) return;
  const action = btn.dataset.action;
  if (action === "copy-daily") void copyDaily(btn);
  if (action === "race-last") {
    const last = history[history.length - 1];
    if (last) startRace(last);
  }
  if (action === "race") {
    const saved = history[Number(btn.dataset.index)];
    if (!saved) return;
    closeStats();
    startRace(saved);
  }
  if (action === "export") downloadExport(history, results, experiment);
  if (action === "import") importFile.click();
  if (action === "size") {
    const size = TEXT_SIZES.find((sz) => sz === btn.dataset.size);
    if (size) settings = { ...settings, textSize: size };
    saveSettings(settings);
    applySettings();
    startNewTest(); // the caret position depends on the text size, so redraw the test
    btn.focus(); // stay in the menu, so you can keep trying sizes
  }
  const accountNote = account.current() ? " your account keeps its copy of your results." : "";
  if (action === "reset-data" && window.confirm(`delete all saved tests and the experiment from this browser?${accountNote}`)) {
    clearSaved();
    settingsNote.textContent = "all saved data deleted";
    if (!statsPanel.hidden) renderStats();
  }
  if (action === "experiment-reset") {
    experiment = newExperiment();
    saveExperiment(experiment);
    activeStep = null;
    renderStats();
  }
  if (action === "experiment-next") {
    activeStep = nextStep(experiment);
    if (activeStep === null) return;
    race = null;
    closeStats();
    startNewTest();
  }
}

// reading the chosen export file, merging it in, then showing how many tests were new
importFile.addEventListener("change", () => {
  const file = importFile.files?.[0];
  importFile.value = "";
  if (!file) return;
  void file.text().then((raw) => {
    const result = mergeImport(raw, history, results, experiment);
    if (result) {
      history = result.history;
      results = result.results;
      saveResults(results);
      experiment = result.experiment;
      saveHistory(history);
      saveExperiment(experiment);
      account.sync();
    }
    settingsNote.textContent = result ? `imported ${result.added} new tests` : "that file isnt a typeversity export";
    if (!statsPanel.hidden) renderStats();
  });
});

resultsDisplay.addEventListener("click", handleAction);
statsPanel.addEventListener("click", handleAction);
settingsPanel.addEventListener("click", handleAction);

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
  const codeMode = selectedTypeMode === "code" && activeStep === null;
  // tab only types in code mode, everywhere else it moves focus like normal so the page is never a keyboard trap
  // and shift tab always leaves the text box
  if (e.key === "Tab" && (!codeMode || e.shiftKey)) return;
  e.preventDefault(); // enter must never insert on its own
  if (!codeMode || e.repeat) return;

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

// dim the words with a hint whenever the text box isnt focused
hiddenInput.addEventListener("focus", () => wordsWrapper.classList.remove("blurred"));
hiddenInput.addEventListener("blur", () => {
  // a finished test disables the box on purpose, thats not a lost focus
  if (!testEnded) wordsWrapper.classList.add("blurred");
});

// typing a letter anywhere outside a button jumps back into the test
document.addEventListener("keydown", (e) => {
  if (e.target === hiddenInput || hiddenInput.disabled) return;
  if (isControl(e.target)) return;
  if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) hiddenInput.focus();
});

// kick off the first test on page load, syncing happens behind it and never holds up typing
startNewTest();
if (accountsEnabled) account.sync();
