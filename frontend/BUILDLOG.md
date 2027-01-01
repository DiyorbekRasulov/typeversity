# build log

a running log of how typeversity got built. what i built, what broke, what i learned. writing this as i go so its honest instead of me trying to remember everything later.

## why this project

i wanted a portfolio project that would actually stand out for internship applications. typing test clones are common so i wanted mine to be different. its a terminal themed typing trainer for developers and students. it mixes speed practice with actual studying, typing real code, cs definitions, and textbook concepts instead of just random words.

## tech stack

frontend is vanilla javascript using es modules, vite as the build tool, plain css.

planned backend is java, spring boot, spring security with my own jwt auth instead of auth0. wanted to actually understand how auth works instead of plugging in a service, and it gives me something real to talk about in interviews.

planned database is h2 for local dev, moving to a free tier postgres once its deployed.

## progress log

### session 1, project setup
scaffolded the frontend with vite using the vanilla js template. set up the folder structure as a monorepo, frontend and backend folders, with core, ui, data, and api subfolders inside frontend/src so logic and rendering stay separate.

### session 2, core typing engine
built typingEngine.js, it tracks what i type against the target text character by character and returns the status of each character, correct, incorrect, or pending. built renderWords.js to draw the colored letters. had to group letters into word level spans so a word wouldnt visually split across two lines when it wrapped.

### session 3, timer and stats
added timer.js for the countdown and stats.js for wpm and accuracy math. ran into a bug where multiple timers could end up running at once if i started a new test before the old timer actually stopped, made the countdown go negative. fixed it by stopping any existing timer before starting a new one, and added a guard so the end of test logic can only run once per test.

### session 4, restart and multiple time modes
refactored so the whole test setup lives inside one reusable startNewTest function. same function runs on page load, mode switch, and restart so i dont have to duplicate setup logic everywhere.

### session 5, caret and terminal redesign
added an animated caret that follows my typing position in real time. redesigned the whole thing to look like an actual terminal window, title bar, the three colored dots, green on black color scheme, guest@typeversity prompt line. wanted it to look like my own thing instead of another monkeytype clone.

### session 6, live wpm graph
added a wpm tracker that samples my wpm once a second during a test, drew it as an inline svg line graph on the results screen. doesnt have a hover tooltip or axis labels yet, thats on the list for later polish.

### session 7, code snippet mode
added a second mode, real code snippets in javascript, python, and java instead of random words, with a language filter. hit two bugs here. pressing tab was moving browser focus off the input instead of typing a tab character, fixed by intercepting and blocking the default tab behavior. auto indent on enter kept landing one character short no matter what i tried, turned out a single line input element silently strips newline characters when you set its value through javascript. switched the hidden input to a textarea instead, which actually preserves newlines, and that fixed it.

## whats next

cs definitions and textbook snippet mode, this is the actual point of typeversity, studying by typing.
leetcode specific snippet set.
backend, spring boot, my own jwt auth, saving results per user.
progress over time graph across sessions, not just one test.
daily challenge and ghost racing.
deployment.
### session 8, typescript, tests, ci, and cutting the backend
decided to finish this as a frontend only app instead of building accounts first. the goal is a live link that works on the first click with no signup, so everything gets saved in the browser with localStorage. the spring boot backend with jwt auth lives on the archive/backend branch now, nothing was lost, it just isnt part of what ships.

converted the frontend to typescript in strict mode. the typing logic now lives in src/core as plain functions with no dom access, and eslint enforces that so the ui cant leak into it. the ui files are thin and just render and forward events.

rewrote the engine as a reducer. every input is an event like an insert, a backspace, a paste or an ime commit, and the engine returns a new session instead of mutating one. every keystroke gets recorded with a timestamp, which is what the adaptive drills will need.

stopped reading the whole textarea value on every input. the browser beforeinput event says exactly what kind of input happened, so now paste and autocorrect get blocked and counted, held key auto repeat gets ignored, ctrl backspace deletes a word, and ime or dead key accents only commit once the composition finishes.

fixed two bugs that were there before. accuracy forgot mistakes once you backspaced over them, now every wrong keystroke counts. pasting used to count toward wpm. also curly quotes, em dashes, non breaking spaces and windows line endings in a target now match what a normal keyboard types.

the caret now moves with transform instead of left and top so it doesnt force layout, and only the chars that changed get repainted instead of rebuilding the whole display every keystroke. caret blink turns off for reduced motion.

added vitest with tests for the engine, stats, input mapping, auto indent, generators and rendering, plus a github actions workflow that runs lint, typecheck, tests and build on every push.

### session 9, adaptive drills, heatmap, and the experiment
picked one headline feature instead of ten, adaptive drills that go after my weakest letter pairs.

every finished test now gets saved to localStorage, the target text plus every keystroke with its timing. from that the app scores each key and each letter pair by expected cost per keystroke, the average time it takes plus the error rate priced at about a second per mistake, since fixing a typo means noticing it, backspacing and retyping. keys i have barely typed get blended toward my overall average so one unlucky miss doesnt make a key look like my worst one.

drill mode takes my five most expensive pairs and builds 30 words around them from a bigger pool of about a thousand common words, cycling through the pairs so each one gets the same reps. it waits until i have a few hundred keystrokes of history before it starts adapting.

the stats panel shows a keyboard heatmap where brighter keys cost more, with the number on each key so colour isnt the only signal, plus a table of my weakest pairs and an export button.

the hard part was proving drills actually work and not just that i got warmed up. so the experiment splits my ten weakest pairs into two matched groups by coin flip, drills only ever train one group, and longer probe tests mix both groups equally. if the drilled group improves more than the untouched group, that difference is the drill effect and general practice cancels out. drills and probes also use different words so i cant just memorise the probe words, and drill words that contain an untouched pair get skipped. the result comes with a 95% bootstrap interval.

before trusting it on myself i tested the analysis against a fake typist. when drilling lowers the typists error rate the analysis finds an effect, and when drilling does nothing the interval includes zero. those are unit tests now so the measurement cant quietly break.

### session 10, shipping it
set up github pages through the ci workflow, it only deploys when every check on main passes so the live site is always a version that passed.

did an accessibility pass. the untyped letters were #444 on almost black, about 2 to 1 contrast, which is way under the 4.5 to 1 minimum, bumped them to #808080. mode buttons got brighter too. buttons get a visible focus ring for keyboard users. tab used to be blocked everywhere, which made the page a keyboard trap, now tab only types in code mode and shift tab always gets you out. the target text is now readable by screen readers, and when the text box loses focus the words dim with a hint on how to get back.

fixed a few things i found while recording the demo. a typo on the very last char used to end the test before you could fix it, now the last char has to be right. a wrapped line could start with a blank space, now the space sticks to the end of its word. the window used to jump when results or stats opened because it was centered vertically, now its pinned to the top. the graph got a max wpm label and a time label.

added a benchmark script for the engine so the latency claim in the readme has a number behind it, about 2 microseconds per keystroke.

wrote the readme with a demo gif, why this exists, architecture, and results.

### session 11, fixing the first deploy
the first deploy failed because github pages wasnt turned on yet when the workflow ran. rerunning just the deploy job a day later failed too, because the built site artifact only lives for one day by default and it had already expired. bumped the retention to a week, added a concurrency group so two quick pushes cant race each other to the live site, and moved every action to its newest major version since the old ones were running on a deprecated node. also added a favicon so the browser stops logging a 404, and a description for link previews.

### session 12, personalization without accounts
wanted personalization but didnt want to add accounts yet, since the whole point is that it works on the first click with no signup. so settings live in localStorage like everything else.

you can set a name that replaces guest in the shell prompt and title bar. it gets cleaned to lowercase letters, numbers and underscores, max 16, same idea as a unix username, which also means it can never inject html. text size has small, medium and large, and everything in the typing area including the caret scales off one css variable.

added import next to export. the main thing accounts would give me is keeping my history across computers, and export plus import covers that with no backend. importing merges instead of replacing, a test that already exists is matched by its timestamp and text so importing the same file twice doesnt duplicate anything. experiments cant really be merged session by session so it keeps whichever one got further. also added a reset data button with a confirm step.

found a bug while doing this, the page grabbed focus back to the typing box on every click and every letter key, so you couldnt type in the name box. inputs are now skipped.

### session 13, racing my past self
added ghost racing. after a test theres a race this run button, and the stats panel lists my last five runs. racing one brings back the same text with a second amber caret that replays exactly how i typed it, with a line saying how many chars im ahead or behind.

history already saved every keystroke with its time, so the ghost needed no new storage and works on runs from before this feature existed. two things arent saved though. backspaces arent, so when the ghost fixes a mistake it jumps back on the next key instead of stepping back. auto indent in code mode isnt either, but it always follows an enter so the ghost works it out from the text.

the tricky part was the finish line. most timed runs stop halfway through the text, so there was nothing fair to compare. now the race only covers the words the ghost finished, runs with no time limit, and whoever gets to the end first wins. a test checks that the real engine and the ghost finish at the same moment when given the same keys.

experiment runs cant be raced, because retyping those texts would train the letter pairs the experiment is supposed to leave alone.

this is also the first feature i did through a branch and a pull request instead of pushing straight to main.

### session 14, themes
got tired of the green on black so i added a theme picker at the bottom of the page. terminal is still the default, and there are two dark ones, midnight and espresso, and two light ones, paper and sakura. those four also drop the terminal window, the prompt and the dollar signs, so they feel like a normal app and not just the same thing in another colour. the choice is saved with the other settings.

every colour used to be written straight into the css, so i moved them all into variables. now a theme is one block of colours plus its name in the settings file. the dollar signs were typed into every button label, so i moved those into css too, that way a theme can turn them off.

two things to get right. themes use different fonts, so switching in the middle of a test moves the letters, and both carets have to be placed again. and its easy to pick a nice colour thats too faint to read, so a test reads the css and checks every theme against the wcag contrast formula. that test also caught that some heatmap keys were too hard to read in the original theme, so black text now kicks in a bit later.

### session 15, daily challenge
added a daily mode. everyone gets the same 40 words on the same day, and after finishing you see your best run today, how many tries it took and your streak. copy result puts it in a few lines you can paste to a friend.

normally this would need a server to hand out the text, but the date works as the seed for the random word picker, so every browser comes up with the same words by itself. the random generator is the same seeded one the experiment already used.

the streak isnt stored anywhere, it gets worked out from the saved history each time so it cant get out of sync. a run only counts if its text matches the text for the day it was started. that means racing yesterdays daily today doesnt count as todays, and starting right before midnight still counts for the day you started.

two limits i know about. history keeps the last 300 tests, so a really long streak would get cut off, and changing the word list would change every past daily text and reset streaks. a test pins the first words of one date so i cant do that by accident.

no leaderboard yet, since that would need a server and a way to stop people faking scores.

### session 16, lifetime progress
wanted to see how much i actually type, like the profile page on monkeytype. the stats panel now shows how many tests i did today, this week, this month, this year and in total, with average speed, best speed, accuracy and time spent typing for each.

history couldnt do this because it saves every keystroke, so it only keeps the last 300 tests or the browser storage would fill up. so every test now also saves one short row that never gets deleted, just when it happened, the mode, speed, accuracy and how long it took. thousands of those fit. tests already in history get counted too, so i didnt start from zero.

export and import carry the rows, and importing matches tests by the exact time they finished, so moving between two computers doesnt count anything twice.

this is also the groundwork for accounts. each row is what a row in the database would look like, so when accounts exist these can be uploaded as they are.

### session 17, accounts and a database
brought the spring boot backend back from the archive branch. i shelved it because nothing needed it, but now something does, i want my totals on every computer and a badge for each year ive had an account, and the signup date has to come from a server or anyone could fake it.

you can register, log in, see your account, delete it, and save and read your test results. typing still works without any of this, the backend being off or asleep should never stop anyone from typing.

logging in gives you a signed token instead of a session, so the server doesnt have to remember who is logged in. i planned to use a separate jwt library for this but spring security already reads and checks tokens, so theres a lot less security code i could get wrong.

the tables are made by flyway from a sql file now instead of hibernate guessing them from the java classes, so every change to the database is written down and runs the same everywhere. on my machine its an h2 file, on a real server its postgres, and ci runs the tests on postgres.

saving is safe to repeat. the database only allows one row per account per finish time, so if the page isnt sure an upload arrived it can just send it again. there is no user id in any url, the server only looks at who the token belongs to, so theres nothing to change to see someone elses data.

still missing: the login form on the page, hosting, and a limit on how many times you can guess a password.

### session 18, logging in and yearly badges
the page can use the accounts now. theres a log in button next to stats, and once youre in it turns into a profile with your badge, the day you joined and when the next badge comes. every full year gets its own coin with its own colour, like the yearly coins in counter strike, and you keep all the old ones. after ten years the last design keeps counting up.

syncing downloads what the account has once, then only sends the tests it doesnt have, in batches. it runs after each test in the background. if the server is asleep or down it says so and the test is still saved in the browser, and the next sync sends whatever is missing.

the case i nearly missed was two people using the same computer. the browser keeps tests after you log out, so the next person to log in would have gotten all of them added to their account. now the browser remembers whose tests it has, and asks before removing them when someone else logs in.

only the short result rows go to the account, not every keystroke, so racing old runs and the heatmap still only know about the browser youre on.

the live site hides the log in button until the backend is hosted somewhere.

### session 19, a top bar
settings were hidden at the bottom of the stats panel, which made no sense. now the top left corner has the site name, a gear and my username. clicking the name starts a new test, the gear has the theme, text size and data buttons, and the username has the account and badges.

i thought about putting everything under the username, but themes work without an account, and someone looking for them wouldnt think to click on a name.

the small stuff took the longest. opening one menu closes the other, clicking anywhere else closes both, and escape closes an open menu first and only restarts the test when nothing is open.
