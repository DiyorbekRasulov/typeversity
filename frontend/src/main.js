import "./style.css";
import { generateWords } from "./core/wordGenerator.js";
import { createTypingEngine } from "./core/typingEngine.js";
import { renderWords } from "./ui/renderWords.js";

const words = generateWords(20);
const engine = createTypingEngine(words);

// build the page structure once
document.querySelector("#app").innerHTML = `
  <h1>SpeedType</h1>
  <div id="wordsDisplay"></div>
  <input type="text" id="hiddenInput" autocomplete="off" autofocus />
`;

const wordsDisplay = document.querySelector("#wordsDisplay");
const hiddenInput = document.querySelector("#hiddenInput");

// draw the initial state, all letters pending
wordsDisplay.innerHTML = renderWords(engine.getCharStates());

// every time the user types, update the engine and redraw
hiddenInput.addEventListener("input", (e) => {
  engine.handleInput(e.target.value);
  wordsDisplay.innerHTML = renderWords(engine.getCharStates());

  if (engine.isFinished()) {
    hiddenInput.disabled = true;
    console.log("test finished");
  }
});

// keep focus on the input so keystrokes are always captured
hiddenInput.focus();