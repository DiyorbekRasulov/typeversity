# typeversity

![typeversity demo: a drill built from weak letter pairs, then the key heatmap](docs/demo.gif)

**Live:** https://diyorbekrasulov.github.io/typeversity/ (no signup, everything stays in your browser)

## Why this exists

Most typing tests give you random words and a WPM number, and you're left guessing what to practice. Typeversity records every keystroke with its timing, works out which letter pairs actually cost you the most time, and builds drills out of real words that hit those pairs. It's terminal themed and has code snippet and CS definition modes, because I wanted something I'd use as a CS student. The point I cared about most was proving the drills work, not just claiming they do, so there's a controlled experiment built into the app.

## Architecture

```
frontend/src
├── core/      pure typescript, no dom, lint enforced
│   ├── session.ts     reducer: (session, input event) -> new session
│   ├── normalize.ts   curly quotes, dashes, nbsp, crlf, NFC, code points
│   ├── inputMap.ts    browser beforeinput / composition -> engine events
│   ├── stats.ts       wpm, accuracy, per key and per bigram latency
│   ├── weakness.ts    cost per keystroke = latency + error rate x 1000 ms, smoothed
│   ├── drill.ts       builds drills round robin over target bigrams
│   ├── history.ts     compact saved sessions, validated on load
│   ├── ghost.ts       turns a saved run into a ghost you can race
│   ├── results.ts     one short row per test, totals per day, week, month, year, lifetime
│   ├── daily.ts       daily text from the date, streak from history
│   └── experiment.ts  matched groups, probes, difference in differences, bootstrap
├── ui/        thin rendering: caret, heatmap, graph, localStorage
└── main.ts    wires dom events to the core
```

- **The engine is a pure reducer.** Every input (key, IME commit, paste, backspace, auto indent) is an event, and the engine returns a new session. That makes every edge case a one-line unit test, and lets saved sessions be replayed.
- **Input comes from `beforeinput`, not from diffing the textarea.** The browser says what kind of input happened, so paste, drop and autocorrect are blocked and counted, held key auto repeat is ignored, Ctrl+Backspace deletes a word, and IME or dead key accents only count when the composition commits.
- **Rendering is incremental.** The text is built once per test, then each keystroke only changes the classes of the characters that changed. The caret moves with `transform`, so it never forces a layout.
- **Storage is local first.** History and the experiment live in `localStorage` with a JSON export. Typing never needs an account or a server.
- **Ghost races reuse the saved keystrokes.** Finish a test, hit `$ race this run`, and a second caret replays it with the original timing. The race covers only the words the ghost finished, so a run that hit the time limit still has a finish line. The ghost follows the clock instead of counting frames, so a slow frame can't slow it down.
- **Lifetime totals are separate from history.** History holds every keystroke, so it stops at the last 300 tests. Each test also saves one short row (time, mode, speed, accuracy, duration) that's never dropped, and the today, week, month, year and lifetime numbers are added up from those.
- **The daily challenge has no server.** The date seeds the random word picker, so everyone gets the same 40 words on the same day. Tries, best run and streak are worked out from saved history, and `copy result` gives you a few lines to paste to a friend.
- **Themes are only css variables.** There are five, picked at the bottom of the page: terminal, midnight, espresso, paper and sakura. All but terminal also drop the shell window, prompt and `$` signs. A new theme is one block in `style.css` and its name in `settings.ts`.
- **Accounts are a separate Spring Boot API in `backend/`.** Sign up, log in, and save test results to Postgres (a local H2 file in development). Passwords are hashed with bcrypt, logins are signed tokens that last 30 days, and saving the same test twice only counts it once. The page syncs in the background after each test, so a server that's asleep or down never holds up typing. The signup date comes from the server, and every full year earns a new badge. The live site hides accounts until the API is hosted.
- **CI** runs lint, strict type check, tests and build on every push, runs the backend tests against a real Postgres, and deploys to GitHub Pages only when main is green.

## Results

### Do the drills work?

The experiment is in the app under `$ stats`. Calibration finds your 10 weakest letter pairs, and they're split into two matched groups by coin flip. Drills only ever train the first group. Longer probe tests mix both groups equally, using a different set of words than the drills so you can't just memorize them. The drill effect is how much more the drilled group improved than the untouched group, so warm-up and general practice cancel out. It reports a 95% bootstrap interval.

_Results coming soon: the experiment is being run now._

To reproduce: run the 25 sessions, export, then `cd frontend && npm run analyze -- path/to/export.json`.

**Is the analysis itself right?** It's checked against a simulated typist in the unit tests. When drilling really lowers the simulated error rate, the analysis finds an effect with an interval below zero. When drilling does nothing, the interval includes zero.

### Input latency

The engine handles a keystroke in a median of **1.7 µs** (p99 **8.9 µs**), measured over 88,400 keystrokes at the end of a 442 character test (`npm run bench`). A 60 Hz frame is 16,700 µs, so the engine uses well under 0.1% of a frame.

### Correctness

**131 unit tests** cover the engine, stats, lifetime progress, syncing, yearly badges, input mapping, drills, history, ghost races, the daily challenge, settings, the experiment and rendering. That includes backspace and Ctrl+Backspace, paste, held keys, IME commits, decomposed accents, emoji, curly quotes, em dashes, non breaking spaces and Windows line endings.

### Accessibility

- Works with only a keyboard. Esc restarts, and Shift+Tab always leaves the text box, so it's never a keyboard trap.
- All text in every theme meets WCAG AA contrast (4.5:1), and a unit test fails if a theme breaks that.
- Blink and slide animations turn off with `prefers-reduced-motion`.
- The target text is exposed to screen readers.
- The heatmap shows a number on every key, so color is never the only signal.

## Run it locally

```
cd frontend
npm install
npm run dev
```

The backend is optional and needs Java 21. It runs on `localhost:8080`:

```
cd backend
./mvnw spring-boot:run
```

Checks: `npm run lint`, `npm run typecheck`, `npm test`, `npm run bench`, and `./mvnw test` for the backend.
