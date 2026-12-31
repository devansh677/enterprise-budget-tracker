# Architecture decisions

## ADR-001: No framework, no build step
**Decision:** plain HTML, CSS and JavaScript in classic scripts under one `BT` namespace.
**Reason:** the brief requires it. ES modules were rejected because browsers block them on `file://`, so double-clicking `index.html` would fail.

## ADR-002: Money as whole paise
**Decision:** store every amount as an integer number of paise.
**Reason:** decimals such as 0.1 + 0.2 do not add up exactly in JavaScript. Integers do.

## ADR-003: Chart.js, kept in the project
**Decision:** use Chart.js 4.6.4 from `vendor/`.
**Reason:** the brief allows it, and a local copy works offline during a demo.

## ADR-004: PDF through the browser's print dialog
**Decision:** a print stylesheet plus "Save as PDF".
**Reason:** it adds no library the brief does not list. The cost is one extra click.

## ADR-005: How monthly and quarterly budgets combine
**Decision:** a quarter uses its own budget if one is set, otherwise the sum of its months. A month uses its own budget if one is set, otherwise an equal share of what is left of the quarter.
**Reason:** departments can plan either way, and every period still gets one clear figure.

## ADR-006: Calendar quarters and years
**Decision:** quarters are Jan–Mar, Apr–Jun, Jul–Sep and Oct–Dec. Years are calendar years.
**Reason:** these quarters also match the Indian financial year's quarters. An April–March year view is a future improvement.
