# Development rules

- Plain JavaScript (ES2020+), loaded as classic scripts so the app opens from a file. Each file adds to one global, `BT`.
- `js/core` holds logic and never touches the page. `js/ui` and `js/views` draw the page and hold no calculations.
- Money is whole paise. Dates are `YYYY-MM-DD` strings. Months are `YYYY-MM`, quarters `YYYY-Qn`.
- All writes go through `BT.store.update()`. Actions validate their input and log the change.
- Build elements with `h()`. Never use `innerHTML`.
- Ask for confirmation before deleting anything.
- Every calculation has a unit test. Never weaken a failing test.
- Don't add dependencies. Chart.js is the only library.
- Out of scope: see `docs/PRD.md`.
