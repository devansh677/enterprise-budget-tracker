# Architecture

The app runs entirely in the browser. It is split into layers, and each layer only uses the ones below it.

```mermaid
flowchart TD
  User([Finance admin]) --> Views
  subgraph Browser
    Views["Pages: js/views<br>Dashboard, Transactions, Departments and budgets,<br>Analytics, Reports, History, Settings"]
    UI["Shared interface: js/ui<br>forms, tables, charts, budget rails"]
    App["App: js/app.js<br>navigation, period, redraw"]
    Core["Logic: js/core<br>money, dates, calc, reports, actions"]
    Store["Store: js/core/store.js<br>load, check, save, back up"]
    LS[("LocalStorage")]
    App --> Views
    Views --> UI
    Views --> Core
    UI --> Core
    UI -- "action" --> Store
    Core --> Store
    Store --> LS
    Store -- "data changed" --> App
  end
  Views --> Files["CSV, PDF and backup files"]
```

## Brief modules and where they live
| Module in the brief | Files |
|---|---|
| Dashboard | `views/dashboard.js` |
| Department Management | `views/departments.js`, `core/actions.js` |
| Budget Management | `views/departments.js`, `core/calc.js` |
| Income and Expense | `views/transactions.js`, `ui/forms.js` |
| Financial Analytics | `views/analytics.js`, `ui/charts.js` |
| Reports | `views/reports.js`, `core/reports.js` |
| Application Settings | `views/settings.js` |

## What happens when an expense is added
1. `forms.js` reads the form and calls `store.update()` with `actions.saveTransaction`.
2. The store makes a copy of the data and gives it to the action.
3. The action checks every field and looks for a duplicate. A problem returns messages and nothing is saved.
4. If all is well, the action adds the record to the copy and writes to the change history.
5. The store saves the copy. Only if that works does the copy become the current data.
6. The store tells `app.js`, which redraws the page with new totals, charts and alerts.

A failure at any step leaves the old data untouched.

## Rules
- `js/core` never touches the page, so Node can test it.
- Pages never calculate totals. They ask `calc.js` or `reports.js`.
- Data changes go through `store.update()` and an action. Restoring a backup, loading the sample and erasing replace the whole data set through `store.replace()`.
- Text from users is added as text, never as HTML.
- Scripts share one global object, `BT`, and load in the order listed in `index.html`.
