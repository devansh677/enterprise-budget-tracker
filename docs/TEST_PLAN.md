# Test scenarios and results

Tested on 31 December 2026 on macOS with Node 24, Chrome and a Chromium-based browser.

## Automated tests: 37 passed, 0 failed
Run `npm test`.

| File | Covers |
|---|---|
| `money-dates.test.js` | Reading and showing amounts, exact sums, impossible dates, quarters, year ends |
| `calc.test.js` | Alert levels at each boundary, budget rules, totals, filters, sample data |
| `actions.test.js` | Validation, duplicates, change history, deleting departments, revisions, settings |
| `store-reports.test.js` | Saving, full storage, damaged data, backup, all report types, CSV, speed |

## Browser scenarios
| # | Scenario | Expected | Result |
|---|---|---|---|
| 1 | Open `index.html` directly from its folder | Dashboard with sample data | Pass |
| 2 | Save an empty expense form | A message for each field, focus on the first | Pass |
| 3 | Add an expense of ₹4,00,000.50 | Totals, status and headline update | Pass |
| 4 | Add the same expense again | Duplicate warning, "Save anyway" offered | Pass |
| 5 | Use `<img src=x onerror=alert(1)>` as a title | Shown as plain text, nothing runs | Pass |
| 6 | Search, edit and delete a transaction | List updates, all three changes in the history | Pass |
| 7 | Add a department with a name already used | Refused with a message | Pass |
| 8 | Set a quarterly budget of ₹3,00,000 | December shows ₹1,00,000 | Pass |
| 9 | Delete a department that has transactions | Must choose a new department, none lost | Pass |
| 10 | Set the warning level above the critical level | Refused with a message | Pass |
| 11 | Switch each report type and download its CSV | Matching totals, six files | Pass |
| 12 | Save a report as PDF | Only the report, readable, in light colours | Pass |
| 13 | Restore an invalid file | Refused, data unchanged | Pass |
| 14 | Erase everything, then restore a backup | All records return | Pass |
| 15 | Damage the saved data and reload | App opens, explains, keeps a copy | Pass |
| 16 | Open every page with no data | Each says what to do next | Pass |
| 17 | View every page at 375 and 768 px | No sideways page scrolling | Pass |
| 18 | Switch to the dark theme | Pages and charts change | Pass |
| 19 | Load, edit and save 10,000 transactions | Stays responsive | Pass, about 31 ms to delete, save and redraw the dashboard |
| 20 | Enter an expense that would reach 92.2% | The form shows Critical before saving | Pass |
| 21 | Choose "Save and add another" | Saved, form stays open, category, department and date kept | Pass |
| 22 | Select a department on the dashboard | Transactions open, filtered to it and the period | Pass |
| 23 | Copy last month's budgets | Fills only departments without one | Pass |
| 24 | Open the tracker with no data | Three setup steps are shown | Pass |
| 25 | Search from the top bar | Transactions open with the matching records | Pass |
| 26 | View the dashboard by month, quarter and year | Key figures and charts change | Pass |

## Problems found and fixed
| Problem | Fix |
|---|---|
| Table buttons were off screen on phones and tablets | Fewer columns and stacked buttons on small screens |
| Charts could appear late | They are now drawn as soon as the page is ready |
| "Expenses" and the year were cut off on phones | These controls now get the full width they need |
| Pie slices were in a different order on two pages | Both now use department order |

## Not tested
Firefox, Safari, Windows, physical phones, and screen readers.
