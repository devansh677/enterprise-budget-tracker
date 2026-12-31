# Presentation and demo guide

## Slides (about 5 minutes)
1. **Problem:** spreadsheets show overspending too late.
2. **Solution:** one dashboard for income, expenses and department budgets.
3. **Architecture:** the diagram in [ARCHITECTURE.md](ARCHITECTURE.md). Logic, storage and pages are separate.
4. **Three decisions:** money as whole paise, totals calculated and never stored, changes made on a copy.
5. **Testing:** 37 automated tests and 26 browser scenarios.
6. **Limits and next steps:** one browser, no login. Next: an API, a database and roles.

## Live demo (about 5 minutes)
Before you start: Settings, **Load sample data**. Check the period says Month, Dec 2026. If you present in January, set the date of new expenses to 31 December 2026, or they will count towards January. From 20 January the sample data moves on a month, so read the month names from the screen.

1. **Dashboard:** point out the budget remaining, then the main chart: spending day by day against the budget line. Marketing is at 111.7% under "Needs attention". Select it to show the transactions behind it.
2. **Add expense:** save it empty to show the checks. Then enter "Server upgrade", 2,00,000, Equipment, Engineering. Before saving, point out the preview: Engineering would go from 81.4% to 92.2% and become Critical. Save it.
3. Add the same expense again to show the duplicate warning. Cancel.
4. **Budgets:** raise Engineering's Dec budget to 20,00,000 with a reason. It drops to 85.3%, and the revision is listed.
5. **Analytics:** pie, bars, and the comparison with last month.
6. **Reports:** Budget vs actual, download the CSV, then show Save as PDF.
7. **Change history**, then **Settings:** dark theme and backup.

## Likely questions
**Why paise and not rupees?** JavaScript decimals are not exact: 0.1 + 0.2 gives 0.30000000000000004. Whole numbers add up exactly.

**What happens if saving fails?** `store.update()` works on a copy. The copy replaces the real data only after it has been saved.

**How is budget use calculated?** Spending ÷ budget × 100, in `calc.js`. Exactly 90% is still Warning, because the brief says Critical is above 90%.

**How do monthly and quarterly budgets work together?** A quarter's own budget wins, otherwise its months are added. A month without its own budget gets a share of its quarter.

**Why not store monthly totals?** They could disagree with the transactions after an edit.

**Why no JavaScript modules?** Browsers block them when a page is opened directly from a file.

**Is it secure?** Not enough for real company data. LocalStorage is not encrypted and there is no login.

**What would you change first for a real company?** A server with logins and a shared database. Only `store.js` and the forms would need major changes.

## Who should know what
Split these between group members, and make sure each person has read their files:
- Money, dates and calculations: `js/core/money.js`, `dates.js`, `calc.js`
- Saving and validation: `js/core/store.js`, `actions.js`
- Pages and forms: `js/views`, `js/ui/forms.js`
- Charts, reports and styling: `js/ui/charts.js`, `js/core/reports.js`, `css/styles.css`
- Tests and documents: `tests`, `docs`
