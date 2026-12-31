# Enterprise Budget Tracker: agent instructions

This file is for every coding agent on this repo (Codex, Claude Code, or any other).
Read all of it at the start of every task. If anything here conflicts with a prompt, ask before acting.

## What we are building
A browser-only budget tracker for an organisation's finance admin (IVB Institute capstone, Group 01).
It records income and expenses, holds monthly and quarterly department budgets, and warns before a budget is overrun.
It uses only HTML, CSS and vanilla JavaScript. Data lives in LocalStorage. There is no build step and no backend.

Details: `docs/PRD.md` (what and why), `docs/ARCHITECTURE.md` (how).

## How a task starts
The user says `Start TASK-014` (or `/task TASK-014` in Claude Code).
If no ID is given, take the first unticked task in `TASKS.md` whose dependencies are done, and say which one you picked.
One task per session. Don't start the next one unless the user says so.

## The task loop (mandatory, in this order, every task)

### 1. READ
Read, in this order:
1. `docs/MEMORY.md`: current state, known issues
2. `TASKS.md`: your task, dependencies and "Done when"
3. `docs/RULES.md`: how to code here (always)
4. `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`
5. `docs/DESIGN.md` if the task touches UI
6. `docs/SECURITY.md` if it touches auth, data, money, secrets or the database
7. The `docs/TEST_PLAN.md` section for the area
8. The existing code in the area. Reuse what exists.

### 2. UNDERSTAND
Restate the task in two or three lines. List anything missing or unclear.
If something blocks the task, stop and ask.

### 3. PLAN
List:
- files to create or change
- the approach
- the tests you will add

**Stop and wait for the user's "go"** if any of these is true:
- the task is size L
- it changes the database schema or shared code
- it changes a decision in `docs/DECISIONS.md`

Otherwise, go on.

### 4. IMPLEMENT
- Make the smallest change that meets "Done when".
- Don't touch unrelated files. Don't refactor code you weren't asked to.
- Don't add features that aren't in the task.

### 5. TEST
Run all of these. All must pass:
```
npm run lint
npm test
```
Add the tests the task and the test plan call for.
Never delete or weaken a failing test to make it pass.

### 6. REVIEW
Review your own change against:
- PRD, ARCHITECTURE, DESIGN, SECURITY, TEST_PLAN
- `docs/RULES.md`

Check each of these:
- correctness
- security and authorisation
- error, loading and empty states
- responsive layout
- accessibility
- performance
- duplication

List every issue.

### 7. FIX
Fix the issues from step 6, then run step 5 again.

### 8. COMMIT
- Commit on a feature or lane branch, never directly on `main`.
- Use a conventional message: `feat(TASK-014): …` (also `fix`, `test`, `chore` or `docs`).
- Make small commits. Never commit secrets or `.env` files.
- Don't push, merge, deploy or open a PR unless the user asks.

### 9. UPDATE DOCS
- `TASKS.md`: tick the task and add the commit hash.
- `docs/MEMORY.md`: update the status, completed items, known issues and next step.
- `docs/DECISIONS.md`: add an ADR for any decision later tasks must follow.
- `docs/ARCHITECTURE.md`: update it if the structure, data model or flows changed.
- `AGENTS.md`: update the Commands section if a script changed.

### Final report (always, at the end)
1. Task ID and one-line result
2. Files changed
3. Tests run, with results
4. Review issues and how each was fixed
5. Remaining issues or follow-ups
6. Suggested next task

## Debugging protocol
1. State the expected behaviour, the actual behaviour, and the steps to reproduce.
2. Find the root cause before changing code:
   - what fails
   - why it fails
   - which file is responsible
   - the smallest fix
   - how to test the fix
3. Write a failing test that reproduces the bug.
4. Apply the smallest fix. Don't refactor unrelated code.
5. Run the tests again.

## Rules
All coding rules are in `docs/RULES.md` (read it in step 1). The ones you must never break:
- Money is always a whole number of paise. Never store or add rupee decimals.
- Every write goes through `BT.store.update()` with a function from `js/core/actions.js`.
- Put user text on the page with `h()` / `textContent`, never `innerHTML`.
- No frameworks, no backend, no build step. `index.html` must work when double-clicked.

## Commands
```
open index.html     # run the app (macOS)
npm run lint        # syntax check every script
npm test            # unit tests (Node 20 or newer, no install needed)
npm run check       # both
```
There is no typecheck or build: the project is plain JavaScript with no build step.
